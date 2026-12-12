/**
 * Master operational client cache (OD-P2B-03 principal-bound; OD-P2B-05 transport cancellation).
 *
 * Classifications:
 * - Authorization-independent platform snapshots: server DIMO R9 global cache (backend only).
 * - Principal/session-bound observations: this module (`boundIdentityKey`, retained critical signals).
 * - Request-local composition state: React hook loading/error + projection tick context in snapshots.
 */
import type { MasterDashboardOperationalDto } from './types';
import {
  mergeOperationalDashboardDto,
  projectOperationalDashboardState,
  type OperationalClientProjection,
  type OperationalClientProjectionContext,
  type OperationalVerificationState,
  type RetainedCriticalSignalObservation,
} from './operational-projection';
import {
  buildOperationalDashboardIdentity,
  canAccessOperationalDashboardCache,
  operationalIdentityKey,
  readOperationalDashboardIdentity,
  type OperationalDashboardIdentity,
} from './operational-identity';
import { registerOperationalAuthReset } from './operational-auth-hook';
import { MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT } from '../../../../shared/master-dashboard/p2b3-deadline-budget.config';
import { shouldSkipMasterDashboardBackgroundPoll } from '../../../../shared/master-dashboard/master-dashboard-polling-budget';
import { loadFrontendMasterDashboardP2b3Budget } from './p2b3-frontend-budget';

export const OPERATIONAL_REQUEST_DEADLINE_I18N_KEY =
  'master.dashboard.operationalRequestDeadlineExceeded' as const;

export const OPERATIONAL_FETCH_UNAVAILABLE_I18N_KEY =
  'master.dashboard.operationalFetchUnavailable' as const;

export type OperationalInflightDispatchReason =
  | 'active'
  | 'deadline_exceeded'
  | 'superseded'
  | 'auth_reset';

function primaryLastKnown(
  retained: RetainedCriticalSignalObservation[],
): MasterDashboardOperationalDto['lastKnownCritical'] {
  const critical = retained.filter((r) => r.severity === 'critical');
  const pick = critical[0] ?? retained[0];
  if (!pick) return null;
  return {
    summary: pick.summary,
    affectedComponent: pick.affectedComponent,
    observedAt: pick.sourceObservedAt,
    uncertain: pick.uncertain,
  };
}

const p2b3Budget = () => loadFrontendMasterDashboardP2b3Budget();
const REFRESH_MS = (): number => p2b3Budget().OPERATIONAL_REFRESH_MS;
let operationalRequestDeadlineMsOverride: number | null = null;
const OPERATIONAL_REQUEST_DEADLINE_MS = (): number =>
  operationalRequestDeadlineMsOverride ?? p2b3Budget().FRONTEND_REQUEST_TIMEOUT_MS;
export const OPERATIONAL_REQUEST_DEADLINE_REASON = 'operational-request-deadline' as const;
const PROJECTION_TICK_MS = 30_000;

type Listener = () => void;

export type OperationalFetchIntent = 'initial' | 'manual' | 'background';

export interface OperationalDashboardRefreshUiState {
  manualInFlight: boolean;
  backgroundInFlight: boolean;
  initialInFlight: boolean;
}

export interface OperationalDashboardSnapshot {
  data: MasterDashboardOperationalDto | null;
  fetchedAt: number;
  lastAttemptAt: number;
  revision: number;
  projection: OperationalClientProjection | null;
  fetchError: string | null;
  identityKey: string | null;
  refreshUi: OperationalDashboardRefreshUiState;
}

let cached: MasterDashboardOperationalDto | null = null;
let cachedAt = 0;
let lastAttemptAt = 0;
let inflightGeneration = 0;
let inflight: Promise<MasterDashboardOperationalDto | null> | null = null;
let inflightAbort: AbortController | null = null;
interface OperationalDispatchLifecycle {
  requestGen: number;
  identityKey: string;
  identity: OperationalDashboardIdentity;
  fetchIntent: OperationalFetchIntent;
  deadlineMs: number;
  deadlineAtMonotonicMs: number;
  outcome: OperationalInflightDispatchReason;
  callerSettled: boolean;
  timeoutFailureApplied: boolean;
  deadlineTimer: ReturnType<typeof setTimeout> | null;
  transportAbort: AbortController;
  /** Settles the caller independently of the transport, which may ignore its AbortSignal. */
  releaseCaller: ((value: null) => void) | null;
}

function operationalRefreshUiFromDispatch(): OperationalDashboardRefreshUiState {
  const intent = activeOperationalDispatch?.fetchIntent ?? null;
  return {
    manualInFlight: intent === 'manual',
    backgroundInFlight: intent === 'background',
    initialInFlight: intent === 'initial',
  };
}

function releaseIntentionallyCancelledDispatch(
  lifecycle: OperationalDispatchLifecycle,
  outcome: 'superseded' | 'auth_reset',
): void {
  lifecycle.outcome = outcome;
  if (lifecycle.callerSettled) return;
  lifecycle.callerSettled = true;
  if (lifecycle.deadlineTimer !== null) {
    clearTimeout(lifecycle.deadlineTimer);
    lifecycle.deadlineTimer = null;
  }
  const release = lifecycle.releaseCaller;
  lifecycle.releaseCaller = null;
  release?.(null);
}

let activeOperationalDispatch: OperationalDispatchLifecycle | null = null;

function operationalMonotonicNowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

function dispatchLifecycleActive(requestGen: number): OperationalDispatchLifecycle | null {
  const active = activeOperationalDispatch;
  if (!active || active.requestGen !== requestGen) return null;
  return active;
}

function detachPreviousInflightTransportOnly(): void {
  const previous = inflightAbort;
  if (!previous || previous.signal.aborted) {
    inflightAbort = null;
    return;
  }
  try {
    previous.abort('superseded-dispatch');
  } catch {
    /* ignore */
  }
  inflightAbort = null;
}
let requestGeneration = 0;
let boundIdentityKey: string | null = null;
let lastFetchError: string | null = null;
let retainedCriticalSignals: RetainedCriticalSignalObservation[] = [];
let compositionReceiptMs: number | null = null;
let serverEvaluatedAtMs: number | null = null;
let verificationState: OperationalVerificationState = 'UNVERIFIED';
const listeners = new Set<Listener>();
let projectionTimer: ReturnType<typeof setInterval> | null = null;
let operationalApiImportDelayMs = 0;
let operationalApiModulePromise: Promise<typeof import('../../lib/api')> | null = null;

function loadOperationalApiModule(): Promise<typeof import('../../lib/api')> {
  if (!operationalApiModulePromise) {
    operationalApiModulePromise = import('../../lib/api');
  }
  return operationalApiModulePromise;
}

let snapshot: OperationalDashboardSnapshot = {
  data: null,
  fetchedAt: 0,
  lastAttemptAt: 0,
  revision: 0,
  projection: null,
  fetchError: null,
  identityKey: null,
  refreshUi: {
    manualInFlight: false,
    backgroundInFlight: false,
    initialInFlight: false,
  },
};

function serverEvaluatedAtFromDto(data: MasterDashboardOperationalDto | null): number | null {
  if (!data?.statusEvaluation?.evaluatedAt) return null;
  const ms = Date.parse(data.statusEvaluation.evaluatedAt);
  return Number.isFinite(ms) ? ms : null;
}

function buildProjectionContext(
  attemptAt: number,
  options?: { atResponseReceipt?: boolean; evaluationNowMs?: number },
): OperationalClientProjectionContext {
  return {
    evaluationNowMs: options?.evaluationNowMs ?? Date.now(),
    compositionReceiptMs,
    serverEvaluatedAtMs,
    clientFetchAtMs: cachedAt,
    lastAttemptAtMs: attemptAt,
    atResponseReceipt: options?.atResponseReceipt === true,
    verificationState,
  };
}

function buildProjection(
  data: MasterDashboardOperationalDto | null,
  attemptAt: number,
  atResponseReceipt = false,
): OperationalClientProjection | null {
  if (!data) return null;
  const receiptAnchor = atResponseReceipt && compositionReceiptMs != null ? compositionReceiptMs : undefined;
  return projectOperationalDashboardState(
    data,
    buildProjectionContext(attemptAt, {
      atResponseReceipt,
      evaluationNowMs: receiptAnchor,
    }),
    retainedCriticalSignals,
  );
}

function ensureProjectionTimer(): void {
  if (projectionTimer != null) return;
  projectionTimer = setInterval(() => {
    if (!cached) return;
    commitSnapshot();
    notify();
  }, PROJECTION_TICK_MS);
}

function commitSnapshot(options?: { atResponseReceipt?: boolean }): void {
  snapshot = {
    data: cached,
    fetchedAt: cachedAt,
    lastAttemptAt,
    revision: snapshot.revision + 1,
    projection: buildProjection(cached, lastAttemptAt, options?.atResponseReceipt === true),
    fetchError: lastFetchError,
    identityKey: boundIdentityKey,
    refreshUi: operationalRefreshUiFromDispatch(),
  };
}

function clearInflightIfCurrent(generation: number): void {
  if (inflightGeneration === generation) {
    inflight = null;
    inflightGeneration = 0;
    inflightAbort = null;
  }
}

function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const name = (err as { name?: string }).name;
  return name === 'AbortError';
}

function isOperationalRequestDeadlineAbort(signal: AbortSignal | undefined): boolean {
  if (!signal?.aborted) return false;
  const reason = (signal as AbortSignal & { reason?: unknown }).reason;
  return reason === OPERATIONAL_REQUEST_DEADLINE_REASON;
}

function applyOperationalFetchFailure(message: string, dispatchIdentity: OperationalDashboardIdentity): MasterDashboardOperationalDto | null {
  if (operationalIdentityKey(dispatchIdentity) !== boundIdentityKey) {
    return null;
  }
  lastFetchError = message;
  verificationState = 'UNVERIFIED';
  retainedCriticalSignals = retainedCriticalSignals.map((r) => ({ ...r, uncertain: true }));
  if (cached) {
    const primary = primaryLastKnown(retainedCriticalSignals);
    cached = { ...cached, lastKnownCritical: primary ?? cached.lastKnownCritical };
  }
  commitSnapshot();
  notify();
  return cached;
}

function applyOperationalFetchFailureForDispatch(
  message: string,
  lifecycle: OperationalDispatchLifecycle,
): MasterDashboardOperationalDto | null {
  if (lifecycle.timeoutFailureApplied) return cached;
  lifecycle.timeoutFailureApplied = true;
  return applyOperationalFetchFailure(message, lifecycle.identity);
}

function settleHardCallerDeadline(
  lifecycle: OperationalDispatchLifecycle,
  dispatchIdentityKey: string,
): MasterDashboardOperationalDto | null {
  if (lifecycle.callerSettled) return null;
  if (lifecycle.outcome === 'superseded' || lifecycle.outcome === 'auth_reset') return null;
  lifecycle.outcome = 'deadline_exceeded';
  try {
    if (!lifecycle.transportAbort.signal.aborted) {
      lifecycle.transportAbort.abort(OPERATIONAL_REQUEST_DEADLINE_REASON);
    }
  } catch {
    /* ignore */
  }
  if (!isStillCurrentDispatch(lifecycle.requestGen, dispatchIdentityKey)) {
    lifecycle.callerSettled = true;
    return null;
  }
  lifecycle.callerSettled = true;
  return applyOperationalFetchFailureForDispatch(OPERATIONAL_REQUEST_DEADLINE_I18N_KEY, lifecycle);
}

function isDispatchMonotonicDeadlineExpired(lifecycle: OperationalDispatchLifecycle): boolean {
  return operationalMonotonicNowMs() > lifecycle.deadlineAtMonotonicMs;
}

function settleDispatchIfMonotonicExpired(
  lifecycle: OperationalDispatchLifecycle,
  dispatchIdentityKey: string,
): MasterDashboardOperationalDto | null {
  if (!lifecycle.callerSettled && isDispatchMonotonicDeadlineExpired(lifecycle)) {
    lifecycle.outcome = 'deadline_exceeded';
    return settleHardCallerDeadline(lifecycle, dispatchIdentityKey);
  }
  return null;
}

function mayCommitOperationalDispatch(lifecycle: OperationalDispatchLifecycle | null): boolean {
  if (!lifecycle) return false;
  if (lifecycle.callerSettled && lifecycle.outcome === 'deadline_exceeded') return false;
  if (lifecycle.outcome === 'deadline_exceeded') return false;
  if (lifecycle.outcome === 'superseded' || lifecycle.outcome === 'auth_reset') return false;
  if (isDispatchMonotonicDeadlineExpired(lifecycle)) {
    lifecycle.outcome = 'deadline_exceeded';
    return false;
  }
  return true;
}

function markActiveOperationalDispatchOutcome(outcome: 'superseded' | 'auth_reset'): void {
  if (activeOperationalDispatch) {
    releaseIntentionallyCancelledDispatch(activeOperationalDispatch, outcome);
  }
}

/** Cancel the active operational dashboard HTTP transport without treating it as a fetch failure. */
function cancelInflightOperationalTransport(reason = 'operational-transport-superseded'): void {
  const active = inflightAbort;
  if (!active || active.signal.aborted) {
    inflightAbort = null;
    return;
  }
  try {
    active.abort(reason);
  } catch {
    /* ignore */
  }
  inflightAbort = null;
}

function abortInflightOperationalTransport(reason = 'operational-transport-superseded'): void {
  if (
    reason === 'superseded-manual-refresh' ||
    reason === 'superseded-dispatch' ||
    reason === 'operational-transport-superseded'
  ) {
    markActiveOperationalDispatchOutcome('superseded');
  } else if (reason === 'auth-reset' || reason === 'identity-boundary' || reason === 'authorization-downgrade') {
    markActiveOperationalDispatchOutcome('auth_reset');
  }
  const active = inflightAbort;
  if (!active || active.signal.aborted) {
    inflightAbort = null;
    return;
  }
  try {
    active.abort(reason);
  } catch {
    /* ignore */
  }
  inflightAbort = null;
}

export function subscribeOperationalDashboard(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify(): void {
  listeners.forEach((l) => l());
}

function assertIdentityBoundary(): OperationalDashboardIdentity | null {
  const identity = readOperationalDashboardIdentity();
  const key = identity && canAccessOperationalDashboardCache(identity) ? operationalIdentityKey(identity) : null;

  if (key !== boundIdentityKey) {
    if (boundIdentityKey != null || cached != null) {
      abortInflightOperationalTransport('identity-boundary');
      requestGeneration += 1;
      inflight = null;
      inflightGeneration = 0;
      cached = null;
      cachedAt = 0;
      lastFetchError = null;
      retainedCriticalSignals = [];
      compositionReceiptMs = null;
      serverEvaluatedAtMs = null;
      verificationState = 'UNVERIFIED';
    }
    boundIdentityKey = key;
  commitSnapshot({ atResponseReceipt: serverEvaluatedAtMs != null && verificationState === 'VERIFIED' });
} else if (identity && !canAccessOperationalDashboardCache(identity)) {
    abortInflightOperationalTransport('authorization-downgrade');
    requestGeneration += 1;
    inflight = null;
    inflightGeneration = 0;
    cached = null;
    cachedAt = 0;
    retainedCriticalSignals = [];
    compositionReceiptMs = null;
    serverEvaluatedAtMs = null;
    verificationState = 'UNVERIFIED';
    boundIdentityKey = null;
    commitSnapshot();
    return null;
  }

  return identity;
}

export function getOperationalDashboardSnapshot(): OperationalDashboardSnapshot {
  assertIdentityBoundary();
  return snapshot;
}

export function getCachedOperationalDashboard(): {
  data: MasterDashboardOperationalDto | null;
  fetchedAt: number;
  lastAttemptAt: number;
  projection: OperationalClientProjection | null;
  fetchError: string | null;
} {
  assertIdentityBoundary();
  return {
    data: snapshot.data,
    fetchedAt: snapshot.fetchedAt,
    lastAttemptAt: snapshot.lastAttemptAt,
    projection: snapshot.projection,
    fetchError: snapshot.fetchError,
  };
}

export function getOperationalClientProjection(): OperationalClientProjection | null {
  assertIdentityBoundary();
  return snapshot.projection;
}

function commitOperationalDashboard(
  incoming: MasterDashboardOperationalDto,
  identity: OperationalDashboardIdentity,
  requestGen: number,
  dispatchIdentityKey: string,
  receiptMs: number,
  lifecycle: OperationalDispatchLifecycle,
): void {
  if (activeOperationalDispatch !== lifecycle) return;
  if (!mayCommitOperationalDispatch(lifecycle)) return;
  if (requestGen !== requestGeneration) return;
  if (requestGen !== inflightGeneration) return;
  if (operationalIdentityKey(identity) !== boundIdentityKey) return;
  if (operationalIdentityKey(identity) !== dispatchIdentityKey) return;

  const platformHealthPartial = Boolean(incoming.moduleErrors?.platformHealth);
  const provenanceReceiptMs = platformHealthPartial ? compositionReceiptMs : receiptMs;
  const provenanceServerEvalMs = platformHealthPartial
    ? serverEvaluatedAtMs
    : serverEvaluatedAtFromDto(incoming);

  const mergeCtx = {
    evaluationNowMs: receiptMs,
    compositionReceiptMs: provenanceReceiptMs,
    serverEvaluatedAtMs: provenanceServerEvalMs,
    clientFetchAtMs: platformHealthPartial ? cachedAt : receiptMs,
    lastAttemptAtMs: lastAttemptAt,
    atResponseReceipt: !platformHealthPartial,
  };

  const { dto, retained, compositionReceiptEligible } = mergeOperationalDashboardDto(
    cached,
    incoming,
    mergeCtx,
    retainedCriticalSignals,
  );
  retainedCriticalSignals = retained;
  cached = dto as MasterDashboardOperationalDto;
  lastFetchError = null;

  const serverEval = serverEvaluatedAtFromDto(cached);
  if (platformHealthPartial) {
    verificationState = 'UNVERIFIED';
  } else {
    compositionReceiptMs = receiptMs;
    serverEvaluatedAtMs = serverEval;
    cachedAt = receiptMs;
    verificationState =
      compositionReceiptEligible && serverEval != null ? 'VERIFIED' : 'UNVERIFIED';
  }

  commitSnapshot({ atResponseReceipt: compositionReceiptEligible && verificationState === 'VERIFIED' });
  ensureProjectionTimer();
  notify();
}

function isStillCurrentDispatch(requestGen: number, dispatchIdentityKey: string): boolean {
  if (requestGen !== requestGeneration || requestGen !== inflightGeneration) {
    return false;
  }
  const currentIdentity = readOperationalDashboardIdentity();
  if (!currentIdentity || !canAccessOperationalDashboardCache(currentIdentity)) {
    return false;
  }
  const activeKey = operationalIdentityKey(currentIdentity);
  return activeKey === boundIdentityKey && activeKey === dispatchIdentityKey;
}

export async function fetchOperationalDashboard(
  force = false,
  intent: OperationalFetchIntent = force ? 'manual' : 'initial',
): Promise<MasterDashboardOperationalDto | null> {
  const identity = assertIdentityBoundary();
  if (!identity || !canAccessOperationalDashboardCache(identity)) {
    return null;
  }

  const nowMs = Date.now();
  const documentHidden =
    typeof document !== 'undefined' && document.visibilityState === 'hidden';
  const backgroundSkip = shouldSkipMasterDashboardBackgroundPoll({
    intent,
    cachedAtMs: cached ? cachedAt : null,
    evaluationNowMs: nowMs,
    refreshMs: REFRESH_MS(),
    documentHidden,
  });
  if (!force && backgroundSkip.skip && cached) {
    return cached;
  }

  if (!force && cached && nowMs - cachedAt < REFRESH_MS()) {
    return cached;
  }
  if (inflight && !force) return inflight;
  if (inflight && force) {
    if (activeOperationalDispatch) {
      releaseIntentionallyCancelledDispatch(activeOperationalDispatch, 'superseded');
    }
    detachPreviousInflightTransportOnly();
    inflightGeneration = 0;
    inflight = null;
  }

  const requestGen = ++requestGeneration;
  const dispatchIdentityKey = operationalIdentityKey(identity);
  const dispatchIdentity = identity;
  lastAttemptAt = Date.now();

  if (verificationState === 'VERIFIED' || verificationState !== 'REFRESHING') {
    verificationState = 'REFRESHING';
  }
  commitSnapshot();

  const deadlineMs = OPERATIONAL_REQUEST_DEADLINE_MS();
  const startedMonotonic = operationalMonotonicNowMs();
  const lifecycle: OperationalDispatchLifecycle = {
    requestGen,
    identityKey: dispatchIdentityKey,
    identity: dispatchIdentity,
    fetchIntent: intent,
    deadlineMs,
    deadlineAtMonotonicMs: startedMonotonic + deadlineMs,
    outcome: 'active',
    callerSettled: false,
    timeoutFailureApplied: false,
    deadlineTimer: null,
    transportAbort: new AbortController(),
    releaseCaller: null,
  };
  activeOperationalDispatch = lifecycle;
  commitSnapshot();
  notify();
  detachPreviousInflightTransportOnly();
  inflightAbort = lifecycle.transportAbort;

  const runTransportWork = async (): Promise<MasterDashboardOperationalDto | null> => {
    const current = () => dispatchLifecycleActive(requestGen);
    try {
      if (operationalApiImportDelayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, operationalApiImportDelayMs));
      }
      if (!isStillCurrentDispatch(requestGen, dispatchIdentityKey)) return null;
      const lc = current();
      if (!lc || lc.callerSettled) return null;
      if (!mayCommitOperationalDispatch(lc)) {
        if (lc.outcome === 'deadline_exceeded') return null;
        return null;
      }
      const { api } = await loadOperationalApiModule();
      if (!isStillCurrentDispatch(requestGen, dispatchIdentityKey)) return null;
      const lc2 = current();
      if (!lc2 || lc2.callerSettled || !mayCommitOperationalDispatch(lc2)) return null;
      const data = await api.admin.dashboardOperational({ signal: lifecycle.transportAbort.signal });
      const responseReceiptMs = Date.now();
      if (!isStillCurrentDispatch(requestGen, dispatchIdentityKey)) return null;
      const lc3 = current();
      if (!lc3 || lc3.callerSettled || !mayCommitOperationalDispatch(lc3)) {
        const settled = settleDispatchIfMonotonicExpired(lifecycle, dispatchIdentityKey);
        if (settled !== null) return settled;
        return null;
      }
      commitOperationalDashboard(
        data,
        dispatchIdentity,
        requestGen,
        dispatchIdentityKey,
        responseReceiptMs,
        lifecycle,
      );
      return cached;
    } catch (err) {
      const lc = current();
      if (!lc || lc.callerSettled) return null;
      if (isAbortError(err)) {
        if (isOperationalRequestDeadlineAbort(lifecycle.transportAbort.signal) || lc.outcome === 'deadline_exceeded') {
          if (lc.callerSettled) return null;
          if (!isStillCurrentDispatch(requestGen, dispatchIdentityKey)) return null;
          if (!lc.callerSettled) {
            lc.callerSettled = true;
            return applyOperationalFetchFailureForDispatch(OPERATIONAL_REQUEST_DEADLINE_I18N_KEY, lc);
          }
          return null;
        }
        return null;
      }
      if (!isStillCurrentDispatch(requestGen, dispatchIdentityKey)) return null;
      if (lc.callerSettled) return null;
      return applyOperationalFetchFailure(OPERATIONAL_FETCH_UNAVAILABLE_I18N_KEY, dispatchIdentity);
    }
  };

  const hardCallerDeadline = (): Promise<MasterDashboardOperationalDto | null> =>
    new Promise((resolve) => {
      lifecycle.releaseCaller = resolve;
      const armMonotonicDeadline = (): void => {
        if (activeOperationalDispatch !== lifecycle || lifecycle.callerSettled) return;
        const remainingMs = lifecycle.deadlineAtMonotonicMs - operationalMonotonicNowMs();
        if (remainingMs <= 0) {
          lifecycle.releaseCaller = null;
          resolve(settleHardCallerDeadline(lifecycle, dispatchIdentityKey));
          return;
        }
        const tickMs = Math.min(remainingMs, 32);
        lifecycle.deadlineTimer = setTimeout(() => {
          lifecycle.deadlineTimer = null;
          armMonotonicDeadline();
        }, tickMs);
      };
      armMonotonicDeadline();
    });

  inflightGeneration = requestGen;
  const transportPromise = Promise.race([runTransportWork(), hardCallerDeadline()])
    .catch(() => null)
    .finally(() => {
      lifecycle.releaseCaller = null;
      if (lifecycle.deadlineTimer !== null) {
        clearTimeout(lifecycle.deadlineTimer);
        lifecycle.deadlineTimer = null;
      }
      if (activeOperationalDispatch === lifecycle) {
        activeOperationalDispatch = null;
      }
      clearInflightIfCurrent(requestGen);
      commitSnapshot({
        atResponseReceipt: serverEvaluatedAtMs != null && verificationState === 'VERIFIED',
      });
      notify();
    });
  inflight = transportPromise;

  try {
    return await transportPromise;
  } catch {
    return null;
  }
}

export function resetOperationalDashboardAuthBoundary(): void {
  abortInflightOperationalTransport('auth-reset');
  requestGeneration += 1;
  inflight = null;
  inflightGeneration = 0;
  cached = null;
  cachedAt = 0;
  lastAttemptAt = 0;
  lastFetchError = null;
  boundIdentityKey = null;
  retainedCriticalSignals = [];
  compositionReceiptMs = null;
  serverEvaluatedAtMs = null;
  verificationState = 'UNVERIFIED';
  activeOperationalDispatch = null;
  commitSnapshot();
  notify();
}

export function invalidateOperationalDashboard(): void {
  resetOperationalDashboardAuthBoundary();
}

/** Default refresh interval; active refresh window uses `loadFrontendMasterDashboardP2b3Budget()`. */
export const OPERATIONAL_REFRESH_MS = MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT.OPERATIONAL_REFRESH_MS;

export function __setOperationalRequestDeadlineForTests(ms: number | null): void {
  operationalRequestDeadlineMsOverride = ms;
}

export function __getInflightDispatchOutcomeForTests(): OperationalInflightDispatchReason {
  return activeOperationalDispatch?.outcome ?? 'active';
}

/** Test-only: evaluates monotonic deadline commit gate for a lifecycle snapshot. */
export function __mayCommitOperationalDispatchForTests(lifecycle: {
  outcome: OperationalInflightDispatchReason;
  callerSettled: boolean;
  deadlineAtMonotonicMs: number;
}): boolean {
  return mayCommitOperationalDispatch(lifecycle as OperationalDispatchLifecycle);
}

export function __getLastFetchErrorForTests(): string | null {
  return lastFetchError;
}

export function __setOperationalDashboardForTests(
  data: MasterDashboardOperationalDto | null,
  fetchedAt = Date.now(),
  identity?: OperationalDashboardIdentity,
): void {
  const id =
    identity ??
    buildOperationalDashboardIdentity({
      id: 'test-user',
      email: 'test@example.com',
      name: 'Test',
      platformRole: 'MASTER_ADMIN',
      membershipRole: 'MASTER_ADMIN',
      organizationId: null,
      organizationName: null,
      permissions: null,
    });
  boundIdentityKey = operationalIdentityKey(id);
  cached = data;
  cachedAt = fetchedAt;
  lastAttemptAt = fetchedAt;
  lastFetchError = null;
  serverEvaluatedAtMs = data ? serverEvaluatedAtFromDto(data) : null;
  compositionReceiptMs = data ? fetchedAt : null;
  if (data) {
    const mergeCtx = {
      evaluationNowMs: fetchedAt,
      compositionReceiptMs: fetchedAt,
      serverEvaluatedAtMs: serverEvaluatedAtMs,
      clientFetchAtMs: fetchedAt,
      lastAttemptAtMs: fetchedAt,
      atResponseReceipt: serverEvaluatedAtMs != null,
    };
    const { dto, retained } = mergeOperationalDashboardDto(null, data, mergeCtx, retainedCriticalSignals);
    retainedCriticalSignals = retained;
    cached = dto as MasterDashboardOperationalDto;
    verificationState = serverEvaluatedAtMs != null ? 'VERIFIED' : 'UNVERIFIED';
  } else {
    retainedCriticalSignals = [];
    verificationState = 'UNVERIFIED';
  }
  commitSnapshot();
  notify();
}

registerOperationalAuthReset(resetOperationalDashboardAuthBoundary);

/** Test helper — last successful HTTP receipt instant. */
export function __getOperationalCompositionReceiptMsForTests(): number | null {
  return compositionReceiptMs;
}

/** Test helper — client verification lifecycle state. */
export function __getOperationalVerificationStateForTests(): OperationalVerificationState {
  return verificationState;
}

export function __getOperationalInflightAbortSignalForTests(): AbortSignal | null {
  return inflightAbort?.signal ?? null;
}

export function __getOperationalRequestGenerationForTests(): number {
  return requestGeneration;
}

export function __hasOperationalInflightForTests(): boolean {
  return inflight != null;
}

export function __getOperationalRefreshUiForTests(): OperationalDashboardRefreshUiState {
  return getOperationalDashboardSnapshot().refreshUi;
}

export function __getActiveOperationalFetchIntentForTests(): OperationalFetchIntent | null {
  return activeOperationalDispatch?.fetchIntent ?? null;
}

export function __setOperationalApiImportDelayForTests(ms: number): void {
  operationalApiImportDelayMs = Math.max(0, ms);
}

export function __resetOperationalDashboardForTests(): void {
  markActiveOperationalDispatchOutcome('auth_reset');
  abortInflightOperationalTransport('test-reset');
  operationalApiImportDelayMs = 0;
  operationalApiModulePromise = null;
  cached = null;
  cachedAt = 0;
  lastAttemptAt = 0;
  inflight = null;
  inflightGeneration = 0;
  inflightAbort = null;
  requestGeneration = 0;
  boundIdentityKey = null;
  lastFetchError = null;
  retainedCriticalSignals = [];
  compositionReceiptMs = null;
  serverEvaluatedAtMs = null;
  verificationState = 'UNVERIFIED';
  activeOperationalDispatch = null;
  if (projectionTimer) {
    clearInterval(projectionTimer);
    projectionTimer = null;
  }
  snapshot = {
    data: null,
    fetchedAt: 0,
    lastAttemptAt: 0,
    revision: 0,
    projection: null,
    fetchError: null,
    identityKey: null,
    refreshUi: {
      manualInFlight: false,
      backgroundInFlight: false,
      initialInFlight: false,
    },
  };
  listeners.clear();
}