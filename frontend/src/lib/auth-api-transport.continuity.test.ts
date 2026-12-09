// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as transport from './auth-api-transport';
import {
  admitMfaStepUpChallengeCompletion,
  beginMfaStepUpChallengeAttempt,
  onMfaStepUpDialogOpened,
  resetMfaStepUpAdmissionForTests,
} from './mfa-step-up-admission';
import { buildSyntheticAccessJwt } from './access-jwt-claims';
import { setAuth, type AuthUser } from './auth';
import { beginAuthenticatedSession } from './auth-session-refresh';
import { setStepUpToken } from './mfa';

describe('F27 auth dispatch continuity (actual predicates)', () => {
  const authUser: AuthUser = {
    id: 'user-principal',
    email: 'a@b.test',
    name: 'User',
    platformRole: 'MASTER_ADMIN',
    membershipRole: 'MASTER_ADMIN',
    organizationId: null,
    organizationName: null,
    permissions: null,
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    resetMfaStepUpAdmissionForTests();
    beginAuthenticatedSession();
    const initialToken = buildSyntheticAccessJwt('user-principal', 'family-x', 'initial');
    setAuth(initialToken, authUser);
  });

  it('F27-B/C: legitimate MFA access-token rotation admits step-up and ambiguous retry', () => {
    const stored = transport.captureAuthRequestDispatchIdentity();
    const dialogGen = onMfaStepUpDialogOpened();
    const challengeGen = beginMfaStepUpChallengeAttempt();
    const rotated = buildSyntheticAccessJwt('user-principal', 'family-x', 'rotated');
    admitMfaStepUpChallengeCompletion({
      challengeGeneration: challengeGen,
      dialogGenerationAtOpen: dialogGen,
      stepUpToken: 'grant-abc',
      accessToken: rotated,
      user: authUser,
    });
    setAuth(rotated, authUser);
    setStepUpToken('grant-abc');

    expect(transport.authDispatchIdentityUnchanged(stored)).toBe(false);
    expect(transport.authDispatchIdentityAllowsStepUpRetry(stored)).toBe(true);
    expect(transport.authDispatchIdentityAllowsAmbiguousRetry(stored)).toBe(true);
  });

  it('F27-F/G/H: principal, family, and epoch changes are rejected', () => {
    const stored = transport.captureAuthRequestDispatchIdentity();
    setStepUpToken('grant-abc');
    vi.spyOn(transport, 'captureAuthRequestDispatchIdentity').mockReturnValue({
      ...stored,
      accessToken: 't2',
      principalId: 'other-user',
    });
    expect(transport.authDispatchIdentityAllowsStepUpRetry(stored)).toBe(false);

    vi.spyOn(transport, 'captureAuthRequestDispatchIdentity').mockReturnValue({
      ...stored,
      accessToken: 't3',
      tokenFamily: 'other-family',
    });
    expect(transport.authDispatchIdentityAllowsStepUpRetry(stored)).toBe(false);

    vi.spyOn(transport, 'captureAuthRequestDispatchIdentity').mockReturnValue({
      ...stored,
      accessToken: 't4',
      sessionEpoch: 99,
    });
    expect(transport.authDispatchIdentityAllowsStepUpRetry(stored)).toBe(false);
  });

  it('F27-I: unadmitted credential replacement is rejected', () => {
    const stored = transport.captureAuthRequestDispatchIdentity();
    const rotated = buildSyntheticAccessJwt('user-principal', 'family-x', 'stolen');
    setAuth(rotated, authUser);
    expect(transport.authDispatchIdentityAllowsStepUpRetry(stored)).toBe(false);
  });
});