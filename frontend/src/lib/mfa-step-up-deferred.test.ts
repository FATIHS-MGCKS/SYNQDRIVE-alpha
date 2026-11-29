// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { beginAuthenticatedSession, bumpAuthSessionEpoch, resetAuthRefreshCoordinatorForTests } from './auth-session-refresh';
import { clearAuthSession, captureAuthRequestDispatchIdentity, authDispatchIdentityAllowsStepUpRetry } from './auth-api-transport';
import { setAuth, type AuthUser } from './auth';
import { getStepUpToken, setStepUpToken } from './mfa';
import { buildSyntheticAccessJwt } from './access-jwt-claims';
import {
  admitMfaStepUpChallengeCompletion,
  beginMfaStepUpChallengeAttempt,
  getActiveDialogGeneration,
  onMfaStepUpDialogCancelled,
  onMfaStepUpDialogOpened,
  resetMfaStepUpAdmissionForTests,
} from './mfa-step-up-admission';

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

function openDialog() {
  return onMfaStepUpDialogOpened();
}

describe('mfa step-up deferred responses', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    resetAuthRefreshCoordinatorForTests();
    resetMfaStepUpAdmissionForTests();
    beginAuthenticatedSession();
    setAuth(buildSyntheticAccessJwt('principal-a', 'fam-1'), user);
  });

  it('G: stale response after logout denies admission and grant install', () => {
    const stored = captureAuthRequestDispatchIdentity();
    const dialogGen = openDialog();
    const challengeGen = beginMfaStepUpChallengeAttempt();
    clearAuthSession();
    expect(() =>
      admitMfaStepUpChallengeCompletion({
        challengeGeneration: challengeGen,
        dialogGenerationAtOpen: dialogGen,
        stepUpToken: 'grant-g',
        accessToken: buildSyntheticAccessJwt('principal-a', 'fam-1', 'late'),
        user,
      }),
    ).toThrow();
    expect(getStepUpToken()).toBeNull();
    expect(authDispatchIdentityAllowsStepUpRetry(stored)).toBe(false);
  });

  it('H: stale response after relogin denies admission', () => {
    const stored = captureAuthRequestDispatchIdentity();
    const dialogGen = openDialog();
    const challengeGen = beginMfaStepUpChallengeAttempt();
    clearAuthSession();
    beginAuthenticatedSession();
    setAuth(buildSyntheticAccessJwt('principal-a', 'fam-1', 'relogin'), user);
    expect(() =>
      admitMfaStepUpChallengeCompletion({
        challengeGeneration: challengeGen,
        dialogGenerationAtOpen: dialogGen,
        stepUpToken: 'grant-h',
        accessToken: buildSyntheticAccessJwt('principal-a', 'fam-1', 'relogin'),
        user,
      }),
    ).toThrow();
    expect(authDispatchIdentityAllowsStepUpRetry(stored)).toBe(false);
  });

  it('I: stale response after cancel denies admission', () => {
    const stored = captureAuthRequestDispatchIdentity();
    const dialogGen = openDialog();
    const challengeGen = beginMfaStepUpChallengeAttempt();
    onMfaStepUpDialogCancelled();
    expect(() =>
      admitMfaStepUpChallengeCompletion({
        challengeGeneration: challengeGen,
        dialogGenerationAtOpen: dialogGen,
        stepUpToken: 'grant-i',
        user,
      }),
    ).toThrow(/STALE/);
    expect(authDispatchIdentityAllowsStepUpRetry(stored)).toBe(false);
  });

  it('cancel reopen complete uses new dialog generation', () => {
    openDialog();
    onMfaStepUpDialogCancelled();
    const dialogGen2 = openDialog();
    const challengeGen = beginMfaStepUpChallengeAttempt();
    admitMfaStepUpChallengeCompletion({
      challengeGeneration: challengeGen,
      dialogGenerationAtOpen: dialogGen2,
      stepUpToken: 'grant-reopen',
      accessToken: buildSyntheticAccessJwt('principal-a', 'fam-1', 'rot'),
      user,
    });
    const stored = captureAuthRequestDispatchIdentity();
    setAuth(buildSyntheticAccessJwt('principal-a', 'fam-1', 'rot'), user);
    expect(authDispatchIdentityAllowsStepUpRetry(stored)).toBe(true);
  });

  it('malformed access token denied', () => {
    const dialogGen = openDialog();
    const challengeGen = beginMfaStepUpChallengeAttempt();
    expect(() =>
      admitMfaStepUpChallengeCompletion({
        challengeGeneration: challengeGen,
        dialogGenerationAtOpen: dialogGen,
        stepUpToken: 'grant-m',
        accessToken: 'not-a-jwt',
        user,
      }),
    ).toThrow(/MALFORMED/);
  });

  it('missing token family on baseline denied at challenge start', () => {
    setAuth('opaque-no-claims', user);
    openDialog();
    expect(() => beginMfaStepUpChallengeAttempt()).toThrow(/MISSING/);
  });

  it('L: retry without successful challenge denied', () => {
    const stored = captureAuthRequestDispatchIdentity();
    setStepUpToken('grant-only');
    expect(authDispatchIdentityAllowsStepUpRetry(stored)).toBe(false);
  });

  it('J: unrelated same-family access token rotation during challenge denied without grant token', () => {
    const dialogGen = openDialog();
    const challengeGen = beginMfaStepUpChallengeAttempt();
    const baseline = captureAuthRequestDispatchIdentity();
    setAuth(buildSyntheticAccessJwt('principal-a', 'fam-1', 'rotated-in-flight'), user);
    expect(() =>
      admitMfaStepUpChallengeCompletion({
        challengeGeneration: challengeGen,
        dialogGenerationAtOpen: dialogGen,
        stepUpToken: 'grant-j',
        user,
      }),
    ).toThrow(/ACCESS_TOKEN/);
    expect(captureAuthRequestDispatchIdentity().accessToken).not.toBe(baseline.accessToken);
  });

  it('intervening epoch change during in-flight challenge denied', () => {
    openDialog();
    const challengeGen = beginMfaStepUpChallengeAttempt();
    bumpAuthSessionEpoch();
    setAuth(buildSyntheticAccessJwt('principal-a', 'fam-1', 'epoch'), user);
    expect(() =>
      admitMfaStepUpChallengeCompletion({
        challengeGeneration: challengeGen,
        dialogGenerationAtOpen: getActiveDialogGeneration(),
        stepUpToken: 'grant-epoch',
        user,
      }),
    ).toThrow();
  });
});