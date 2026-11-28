// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { beginAuthenticatedSession, resetAuthRefreshCoordinatorForTests } from './auth-session-refresh';
import { setAuth, type AuthUser } from './auth';
import { setStepUpToken } from './mfa';
import { captureAuthRequestDispatchIdentity } from './auth-api-transport';
import { buildSyntheticAccessJwt } from './access-jwt-claims';
import {
  admitMfaStepUpChallengeCompletion,
  beginMfaStepUpChallengeAttempt,
  onMfaStepUpDialogCancelled,
  onMfaStepUpDialogOpened,
  resetMfaStepUpAdmissionForTests,
} from './mfa-step-up-admission';
import { authDispatchIdentityAllowsStepUpRetry } from './auth-api-transport';

const user: AuthUser = {
  id: 'principal-a',
  email: 'a@test',
  name: 'A',
  platformRole: 'MASTER_ADMIN',
  membershipRole: 'MASTER_ADMIN',
  organizationId: null,
  organizationName: null,
  permissions: null,
};

function admitSameSession() {
  onMfaStepUpDialogOpened();
  const gen = beginMfaStepUpChallengeAttempt();
  admitMfaStepUpChallengeCompletion({
    challengeGeneration: gen,
    dialogGenerationAtOpen: 1,
    stepUpToken: 'grant-1',
    accessToken: buildSyntheticAccessJwt('principal-a', 'fam-1', 'rot'),
    user,
  });
}

describe('mfa step-up admission', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    resetAuthRefreshCoordinatorForTests();
    resetMfaStepUpAdmissionForTests();
    beginAuthenticatedSession();
    setAuth(buildSyntheticAccessJwt('principal-a', 'fam-1'), user);
  });

  afterEach(() => {
    resetMfaStepUpAdmissionForTests();
  });

  it('A/B: same session MFA transition and same-family token replacement', () => {
    const stored = captureAuthRequestDispatchIdentity();
    admitSameSession();
    expect(authDispatchIdentityAllowsStepUpRetry(stored)).toBe(true);
  });

  it('C: different principal same epoch denied', () => {
    const stored = captureAuthRequestDispatchIdentity();
    admitSameSession();
    setAuth(buildSyntheticAccessJwt('principal-b', 'fam-1'), { ...user, id: 'principal-b' });
    expect(authDispatchIdentityAllowsStepUpRetry(stored)).toBe(false);
  });

  it('D: same principal different family denied', () => {
    const stored = captureAuthRequestDispatchIdentity();
    admitSameSession();
    setAuth(buildSyntheticAccessJwt('principal-a', 'fam-2'), user);
    expect(authDispatchIdentityAllowsStepUpRetry(stored)).toBe(false);
  });

  it('E: changed epoch denied', () => {
    const stored = captureAuthRequestDispatchIdentity();
    admitSameSession();
    beginAuthenticatedSession();
    expect(authDispatchIdentityAllowsStepUpRetry(stored)).toBe(false);
  });

  it('F: unrelated token rotation with grant only denied without admission binding', () => {
    const stored = captureAuthRequestDispatchIdentity();
    setStepUpToken('orphan-grant');
    setAuth(buildSyntheticAccessJwt('principal-a', 'fam-1', 'rot2'), user);
    expect(authDispatchIdentityAllowsStepUpRetry(stored)).toBe(false);
  });

  it('G/H/I: cancel invalidates admission', () => {
    const stored = captureAuthRequestDispatchIdentity();
    admitSameSession();
    onMfaStepUpDialogCancelled();
    expect(authDispatchIdentityAllowsStepUpRetry(stored)).toBe(false);
  });

  it('K: duplicate challenge admission rejected', () => {
    onMfaStepUpDialogOpened();
    const g = beginMfaStepUpChallengeAttempt();
    admitMfaStepUpChallengeCompletion({
      challengeGeneration: g,
      dialogGenerationAtOpen: 1,
      stepUpToken: 'grant-1',
      user,
    });
    expect(() => beginMfaStepUpChallengeAttempt()).toThrow('MFA_CHALLENGE_ALREADY_ADMITTED');
  });
});