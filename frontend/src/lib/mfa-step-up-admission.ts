import {
  captureAuthRequestDispatchIdentity,
  type AuthRequestDispatchIdentity,
} from './auth-api-transport';
import { setStepUpToken } from './mfa';
import { getStoredUser, setAuth, type AuthUser } from './auth';
import { readAccessJwtContinuityClaims } from './access-jwt-claims';

let activeDialogGeneration = 0;
let activeChallengeGeneration = 0;
let admittedChallengeGeneration: number | null = null;
let admittedGrantToken: string | null = null;
let admittedAuthContext: AuthRequestDispatchIdentity | null = null;
let admittedReplacementAccessToken: string | null = null;
let challengeBaseline: AuthRequestDispatchIdentity | null = null;
let inFlightChallengeGeneration: number | null = null;

export function resetMfaStepUpAdmissionForTests(): void {
  activeDialogGeneration = 0;
  activeChallengeGeneration = 0;
  admittedChallengeGeneration = null;
  admittedGrantToken = null;
  admittedAuthContext = null;
  admittedReplacementAccessToken = null;
  challengeBaseline = null;
  inFlightChallengeGeneration = null;
}

export function getActiveDialogGeneration(): number {
  return activeDialogGeneration;
}

export function onMfaStepUpDialogOpened(): number {
  activeDialogGeneration += 1;
  activeChallengeGeneration = 0;
  admittedChallengeGeneration = null;
  admittedGrantToken = null;
  admittedAuthContext = null;
  admittedReplacementAccessToken = null;
  challengeBaseline = null;
  inFlightChallengeGeneration = null;
  return activeDialogGeneration;
}

export function onMfaStepUpDialogCancelled(): void {
  activeDialogGeneration += 1;
  admittedChallengeGeneration = null;
  admittedGrantToken = null;
  admittedAuthContext = null;
  admittedReplacementAccessToken = null;
  challengeBaseline = null;
  inFlightChallengeGeneration = null;
  setStepUpToken(null);
}

function requireStrictDispatchIdentity(identity: AuthRequestDispatchIdentity, label: string): void {
  if (!identity.principalId.trim()) {
    throw new Error(`MFA_CHALLENGE_MISSING_PRINCIPAL_${label}`);
  }
  if (!identity.tokenFamily.trim()) {
    throw new Error(`MFA_CHALLENGE_MISSING_TOKEN_FAMILY_${label}`);
  }
}

export function beginMfaStepUpChallengeAttempt(): number {
  if (admittedChallengeGeneration != null) {
    throw new Error('MFA_CHALLENGE_ALREADY_ADMITTED');
  }
  if (inFlightChallengeGeneration != null) {
    throw new Error('MFA_CHALLENGE_IN_FLIGHT');
  }
  activeChallengeGeneration += 1;
  const baseline = captureAuthRequestDispatchIdentity();
  requireStrictDispatchIdentity(baseline, 'BASELINE');
  challengeBaseline = baseline;
  inFlightChallengeGeneration = activeChallengeGeneration;
  return activeChallengeGeneration;
}

export function abortMfaStepUpChallengeAttempt(challengeGeneration: number): void {
  if (inFlightChallengeGeneration === challengeGeneration) {
    inFlightChallengeGeneration = null;
    challengeBaseline = null;
  }
}

export function assertSamePrincipalAndFamily(
  before: AuthRequestDispatchIdentity,
  after: AuthRequestDispatchIdentity,
): boolean {
  if (!before.principalId.trim() || !after.principalId.trim()) return false;
  if (!before.tokenFamily.trim() || !after.tokenFamily.trim()) return false;
  return before.principalId === after.principalId && before.tokenFamily === after.tokenFamily;
}

export function admitMfaStepUpChallengeCompletion(input: {
  challengeGeneration: number;
  dialogGenerationAtOpen: number;
  stepUpToken: string;
  accessToken?: string | null;
  user?: AuthUser | null;
}): void {
  if (input.dialogGenerationAtOpen !== activeDialogGeneration) {
    throw new Error('MFA_CHALLENGE_DIALOG_STALE');
  }
  if (input.challengeGeneration !== activeChallengeGeneration) {
    throw new Error('MFA_CHALLENGE_GENERATION_STALE');
  }
  if (inFlightChallengeGeneration !== input.challengeGeneration) {
    throw new Error('MFA_CHALLENGE_NOT_IN_FLIGHT');
  }
  if (admittedChallengeGeneration != null) {
    throw new Error('MFA_CHALLENGE_DUPLICATE_ADMISSION');
  }
  const baseline = challengeBaseline;
  if (!baseline) {
    throw new Error('MFA_CHALLENGE_MISSING_BASELINE');
  }
  requireStrictDispatchIdentity(baseline, 'STORED');
  const currentAtCompletion = captureAuthRequestDispatchIdentity();
  if (baseline.sessionEpoch !== currentAtCompletion.sessionEpoch) {
    throw new Error('MFA_CHALLENGE_SESSION_EPOCH_CHANGED');
  }
  if (!assertSamePrincipalAndFamily(baseline, currentAtCompletion)) {
    throw new Error('MFA_CHALLENGE_INTERVENING_AUTH_CHANGE');
  }

  const grant = input.stepUpToken?.trim();
  if (!grant) {
    throw new Error('MFA_CHALLENGE_MISSING_GRANT');
  }

  if (!input.accessToken?.trim()) {
    if (currentAtCompletion.accessToken !== baseline.accessToken) {
      throw new Error('MFA_CHALLENGE_ACCESS_TOKEN_CHANGED');
    }
  }

  let accessTokenForStore = baseline.accessToken;
  if (input.accessToken != null && input.accessToken.trim() !== '') {
    const replacement = input.accessToken.trim();
    const claims = readAccessJwtContinuityClaims(replacement);
    if (!claims?.sub.trim() || !claims.tokenFamily.trim()) {
      throw new Error('MFA_CHALLENGE_MALFORMED_ACCESS_TOKEN');
    }
    const merged: AuthRequestDispatchIdentity = {
      sessionEpoch: baseline.sessionEpoch,
      accessToken: replacement,
      principalId: claims.sub,
      tokenFamily: claims.tokenFamily,
    };
    if (!assertSamePrincipalAndFamily(baseline, merged)) {
      throw new Error('MFA_CHALLENGE_PRINCIPAL_OR_FAMILY_MISMATCH');
    }
    if (
      currentAtCompletion.accessToken !== baseline.accessToken &&
      currentAtCompletion.accessToken !== replacement
    ) {
      throw new Error('MFA_CHALLENGE_ACCESS_TOKEN_INTERVENING_ROTATION');
    }
    accessTokenForStore = replacement;
    admittedReplacementAccessToken = replacement;
  } else {
    admittedReplacementAccessToken = null;
  }

  admittedChallengeGeneration = input.challengeGeneration;
  admittedGrantToken = grant;
  admittedAuthContext = baseline;
  setStepUpToken(grant);
  const user = input.user ?? getStoredUser();
  if (user && admittedReplacementAccessToken) {
    setAuth(admittedReplacementAccessToken, user);
  }
  challengeBaseline = null;
  inFlightChallengeGeneration = null;
}

export function isMfaStepUpChallengeAdmittedForRetry(stored: AuthRequestDispatchIdentity): boolean {
  if (admittedChallengeGeneration == null || !admittedGrantToken || !admittedAuthContext) return false;
  if (admittedChallengeGeneration !== activeChallengeGeneration) return false;
  if (admittedAuthContext.sessionEpoch !== stored.sessionEpoch) return false;
  if (!assertSamePrincipalAndFamily(admittedAuthContext, stored)) return false;
  const current = captureAuthRequestDispatchIdentity();
  if (admittedReplacementAccessToken) {
    if (current.accessToken !== admittedReplacementAccessToken) return false;
  } else if (current.accessToken !== stored.accessToken) {
    return false;
  }
  return assertSamePrincipalAndFamily(stored, current);
}

export function getAdmittedStepUpGrantToken(): string | null {
  return admittedGrantToken;
}