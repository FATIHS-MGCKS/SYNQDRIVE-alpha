/**
 * Authenticated API transport — 401 refresh wiring (USR-P2E E5C).
 */
import {
  getRefreshToken,
  getStoredUser,
  getToken,
  setAuth,
  type AuthUser,
} from './auth';
import { getStepUpToken, setStepUpToken } from './mfa';
import { readAccessJwtContinuityClaims } from './access-jwt-claims';
import {
  getAdmittedStepUpGrantToken,
  isMfaStepUpChallengeAdmittedForRetry,
} from './mfa-step-up-admission';
import {
  bumpAuthSessionEpoch,
  coalescedAuthRefresh,
  getAuthSessionEpoch,
  hasAlreadyRefreshedFromAccessToken,
  markRefreshedFromAccessToken,
  markRefreshSessionTerminated,
  type RefreshOutcome,
} from './auth-session-refresh';
import { resetOperationalDashboardAuthBoundary } from '../master/dashboard/operational-cache';

const API_V1 = '/api/v1';

export type AuthRequestDispatchIdentity = {
  sessionEpoch: number;
  accessToken: string;
  principalId: string;
  tokenFamily: string;
};

export function captureAuthRequestDispatchIdentity(): AuthRequestDispatchIdentity {
  const accessToken = getToken() ?? '';
  const decoded = accessToken ? readAccessJwtContinuityClaims(accessToken) : null;
  const storedUser = getStoredUser();
  const principalId = decoded?.sub?.trim() || storedUser?.id?.trim() || '';
  const tokenFamily = decoded?.tokenFamily?.trim() ?? '';
  return {
    sessionEpoch: getAuthSessionEpoch(),
    accessToken,
    principalId,
    tokenFamily,
  };
}

/** Initial privileged dispatch: access token and session epoch must match exactly. */
export function authDispatchIdentityUnchanged(stored: AuthRequestDispatchIdentity): boolean {
  const current = captureAuthRequestDispatchIdentity();
  return current.sessionEpoch === stored.sessionEpoch && current.accessToken === stored.accessToken;
}

/**
 * Step-up retry after MFA challenge: same session epoch required; access token may rotate
 * only when a step-up grant is present in session storage (x-step-up-token transport).
 */
/** Ambiguous retry may follow admitted MFA where the access token legitimately rotated. */
export function authDispatchIdentityAllowsAmbiguousRetry(stored: AuthRequestDispatchIdentity): boolean {
  return (
    authDispatchIdentityUnchanged(stored) || authDispatchIdentityAllowsStepUpRetry(stored)
  );
}

export function authDispatchIdentityAllowsStepUpRetry(stored: AuthRequestDispatchIdentity): boolean {
  const current = captureAuthRequestDispatchIdentity();
  if (current.sessionEpoch !== stored.sessionEpoch) return false;
  if (stored.principalId && current.principalId && stored.principalId !== current.principalId) {
    return false;
  }
  if (stored.tokenFamily && current.tokenFamily && stored.tokenFamily !== current.tokenFamily) {
    return false;
  }
  const grant = getStepUpToken();
  const admittedGrant = getAdmittedStepUpGrantToken();
  if (!grant || !admittedGrant || grant !== admittedGrant) return false;
  if (!stored.principalId.trim() || !stored.tokenFamily.trim()) return false;
  if (!current.principalId.trim() || !current.tokenFamily.trim()) return false;
  if (!isMfaStepUpChallengeAdmittedForRetry(stored)) return false;
  return stored.principalId === current.principalId && stored.tokenFamily === current.tokenFamily;
}

/** Paths that must not trigger refresh recovery (prevents recursive auth loops). */
export function isExcludedAuthTransportPath(path: string): boolean {
  const normalized = path.split('?')[0] ?? path;
  return (
    normalized.includes('/auth/login') ||
    normalized.includes('/auth/refresh') ||
    normalized.includes('/auth/logout') ||
    normalized.includes('/auth/switch-organization') ||
    normalized.includes('/auth/login/mfa')
  );
}

export function isIdempotentReadMethod(method: string | undefined): boolean {
  const m = (method ?? 'GET').toUpperCase();
  return m === 'GET' || m === 'HEAD';
}

export function clearAuthSession(redirectToLogin = false): void {
  bumpAuthSessionEpoch();
  markRefreshSessionTerminated();
  resetOperationalDashboardAuthBoundary();
  localStorage.removeItem('synqdrive_token');
  localStorage.removeItem('synqdrive_refresh_token');
  localStorage.removeItem('synqdrive_user');
  setStepUpToken(null);
  if (redirectToLogin && typeof window !== 'undefined') {
    window.location.href = '/login';
  }
}

export async function performBackendTokenRefresh(): Promise<RefreshOutcome> {
  const startedEpoch = getAuthSessionEpoch();
  const staleAccess = getToken() ?? '';
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    return { ok: false, reason: 'revoked' };
  }
  let res: Response;
  try {
    res = await fetch(`${API_V1}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
      cache: 'no-store',
    });
  } catch {
    return { ok: false, reason: 'network' };
  }
  if (startedEpoch !== getAuthSessionEpoch()) {
    return { ok: false, reason: 'revoked' };
  }
  if (res.status === 401 || res.status === 403) {
    return { ok: false, reason: 'revoked' };
  }
  if (!res.ok) {
    return { ok: false, reason: 'denied' };
  }
  const body = (await res.json().catch(() => null)) as {
    accessToken?: string;
    refreshToken?: string;
    user?: AuthUser;
  } | null;
  if (!body?.accessToken || startedEpoch !== getAuthSessionEpoch()) {
    return { ok: false, reason: 'revoked' };
  }
  const user = body.user ?? getStoredUser();
  if (!user) {
    return { ok: false, reason: 'denied' };
  }
  const accessBeforeApply = getToken() ?? '';
  if (staleAccess && accessBeforeApply && accessBeforeApply !== staleAccess) {
    return { ok: false, reason: 'revoked' };
  }
  if (staleAccess) {
    markRefreshedFromAccessToken(staleAccess);
  }
  setStepUpToken(null);
  setAuth(body.accessToken, user, body.refreshToken ?? refreshToken);
  return {
    ok: true,
    accessToken: body.accessToken,
    refreshToken: body.refreshToken ?? refreshToken,
  };
}

function throwIfRequestAborted(signal: AbortSignal | undefined, phase: string): void {
  if (!signal?.aborted) return;
  throw new DOMException(`Aborted during ${phase}`, 'AbortError');
}

function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  return (err as { name?: string }).name === 'AbortError';
}

async function retryAfterRefreshWithoutMutation<T>(input: {
  method: string | undefined;
  originEpoch: number;
  signal?: AbortSignal;
  retry: () => Promise<T>;
}): Promise<T> {
  throwIfRequestAborted(input.signal, 'auth-retry');
  if (isIdempotentReadMethod(input.method)) {
    const result = await input.retry();
    throwIfRequestAborted(input.signal, 'auth-retry-complete');
    const maybeRes = result as Response;
    if (maybeRes instanceof Response && maybeRes.status === 401) {
      if (!input.signal?.aborted && getAuthSessionEpoch() === input.originEpoch) {
        clearAuthSession(true);
      }
      if (input.signal?.aborted) {
        throw new DOMException('Aborted during auth-retry', 'AbortError');
      }
      throw new Error('Session expired');
    }
    return result;
  }
  throw new Error('Session refreshed');
}

/**
 * After a 401 on a non-auth path: refresh once, optionally retry read-only calls.
 */
export async function recoverFromUnauthorized<T>(input: {
  path: string;
  method: string | undefined;
  retry: () => Promise<T>;
  dispatchIdentity: AuthRequestDispatchIdentity;
  signal?: AbortSignal;
}): Promise<T> {
  throwIfRequestAborted(input.signal, 'auth-recovery');

  if (isExcludedAuthTransportPath(input.path)) {
    clearAuthSession(true);
    throw new Error('Session expired');
  }

  const { sessionEpoch: originEpoch, accessToken: originAccess } = input.dispatchIdentity;

  if (getAuthSessionEpoch() !== originEpoch) {
    throw new Error('Stale request');
  }

  const currentAccess = getToken() ?? '';
  const coalesceKey = `${originEpoch}:${originAccess}:${getRefreshToken() ?? ''}`;

  if (originAccess && currentAccess && originAccess !== currentAccess) {
    return retryAfterRefreshWithoutMutation({
      method: input.method,
      originEpoch,
      signal: input.signal,
      retry: input.retry,
    });
  }

  if (originAccess && hasAlreadyRefreshedFromAccessToken(originAccess)) {
    return retryAfterRefreshWithoutMutation({
      method: input.method,
      originEpoch,
      signal: input.signal,
      retry: input.retry,
    });
  }

  throwIfRequestAborted(input.signal, 'auth-refresh');
  const refreshed = await coalescedAuthRefresh(performBackendTokenRefresh, coalesceKey);
  throwIfRequestAborted(input.signal, 'auth-refresh-complete');
  if (!refreshed.ok) {
    if (!input.signal?.aborted && getAuthSessionEpoch() === originEpoch) {
      clearAuthSession(true);
    }
    if (input.signal?.aborted) {
      throw new DOMException('Aborted during auth-refresh', 'AbortError');
    }
    throw new Error('Session expired');
  }

  if (getAuthSessionEpoch() !== originEpoch) {
    throw new Error('Stale request');
  }

  throwIfRequestAborted(input.signal, 'auth-retry-dispatch');
  if (isIdempotentReadMethod(input.method)) {
    const result = await input.retry();
    throwIfRequestAborted(input.signal, 'auth-retry-complete');
    const maybeRes = result as Response;
    if (maybeRes instanceof Response && maybeRes.status === 401) {
      if (!input.signal?.aborted && getAuthSessionEpoch() === originEpoch) {
        clearAuthSession(true);
      }
      if (input.signal?.aborted) {
        throw new DOMException('Aborted during auth-retry', 'AbortError');
      }
      throw new Error('Session expired');
    }
    return result;
  }
  throw new Error('Session refreshed');
}

export { isAbortError };

export function buildAuthorizedHeaders(
  extra?: Record<string, string>,
  stepUpToken?: string | null,
): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(extra ?? {}),
  };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const stepUp = stepUpToken ?? null;
  if (stepUp) headers['x-step-up-token'] = stepUp;
  return headers;
}