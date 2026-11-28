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
let challengeBaseline: AuthRequestDispatchIdentity | null = null;

export function resetMfaStepUpAdmissionForTests(): void {
  activeDialogGeneration = 0;
  activeChallengeGeneration = 0;
  admittedChallengeGeneration = null;
  admittedGrantToken = null;
  admittedAuthContext = null;
  challengeBaseline = null;
}

export function onMfaStepUpDialogOpened(): void {
  activeDialogGeneration += 1;
  activeChallengeGeneration = 0;
  admittedChallengeGeneration = null;
  admittedGrantToken = null;
  admittedAuthContext = null;
  challengeBaseline = null;
}

export function onMfaStepUpDialogCancelled(): void {
  activeDialogGeneration += 1;
  admittedChallengeGeneration = null;
  admittedGrantToken = null;
  admittedAuthContext = null;
  setStepUpToken(null);
}

export function beginMfaStepUpChallengeAttempt(): number {
  if (admittedChallengeGeneration != null) {
    throw new Error('MFA_CHALLENGE_ALREADY_ADMITTED');
  }
  activeChallengeGeneration += 1;
  challengeBaseline = captureAuthRequestDispatchIdentity();
  return activeChallengeGeneration;
}

export function assertSamePrincipalAndFamily(
  before: AuthRequestDispatchIdentity,
  after: AuthRequestDispatchIdentity,
): boolean {
  if (!before.principalId || !after.principalId) return before.accessToken === after.accessToken;
  if (before.principalId !== after.principalId) return false;
  const beforeFamily = before.tokenFamily ?? '';
  const afterFamily = after.tokenFamily ?? '';
  if (beforeFamily && afterFamily && beforeFamily !== afterFamily) return false;
  return true;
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
  if (admittedChallengeGeneration != null) {
    throw new Error('MFA_CHALLENGE_DUPLICATE_ADMISSION');
  }
  const baseline = challengeBaseline ?? captureAuthRequestDispatchIdentity();
  if (baseline.sessionEpoch !== captureAuthRequestDispatchIdentity().sessionEpoch) {
    throw new Error('MFA_CHALLENGE_SESSION_EPOCH_CHANGED');
  }
  const afterToken = input.accessToken?.trim() || baseline.accessToken;
  const afterClaims = readAccessJwtContinuityClaims(afterToken);
  const merged: AuthRequestDispatchIdentity = {
    sessionEpoch: baseline.sessionEpoch,
    accessToken: afterToken,
    principalId: afterClaims?.sub ?? getStoredUser()?.id ?? baseline.principalId,
    tokenFamily: afterClaims?.tokenFamily ?? baseline.tokenFamily,
  };
  if (!assertSamePrincipalAndFamily(baseline, merged)) {
    throw new Error('MFA_CHALLENGE_PRINCIPAL_OR_FAMILY_MISMATCH');
  }
  admittedChallengeGeneration = input.challengeGeneration;
  admittedGrantToken = input.stepUpToken;
  admittedAuthContext = baseline;
  setStepUpToken(input.stepUpToken);
  const user = input.user ?? getStoredUser();
  if (user && input.accessToken) {
    setAuth(input.accessToken, user);
  }
  challengeBaseline = null;
}

export function isMfaStepUpChallengeAdmittedForRetry(stored: AuthRequestDispatchIdentity): boolean {
  if (admittedChallengeGeneration == null || !admittedGrantToken) return false;
  if (admittedChallengeGeneration !== activeChallengeGeneration) return false;
  if (!admittedAuthContext) return false;
  if (admittedAuthContext.sessionEpoch !== stored.sessionEpoch) return false;
  return assertSamePrincipalAndFamily(admittedAuthContext, stored);
}

export function getAdmittedStepUpGrantToken(): string | null {
  return admittedGrantToken;
}