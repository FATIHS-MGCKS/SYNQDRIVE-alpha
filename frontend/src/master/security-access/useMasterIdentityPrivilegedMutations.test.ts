// @vitest-environment happy-dom
import { act } from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook } from '../../test/renderHook';
import * as admission from './master-identity-privileged-admission';
import { MASTER_IDENTITY_STEP_UP_ACTION } from './master-identity-privileged-admission';
import * as transport from '../../lib/auth-api-transport';
import { setStepUpToken } from '../../lib/mfa';
import {
  admitMfaStepUpChallengeCompletion,
  beginMfaStepUpChallengeAttempt,
  onMfaStepUpDialogOpened,
  resetMfaStepUpAdmissionForTests,
} from '../../lib/mfa-step-up-admission';
import { buildSyntheticAccessJwt } from '../../lib/access-jwt-claims';
import { setAuth, type AuthUser } from '../../lib/auth';
import { beginAuthenticatedSession } from '../../lib/auth-session-refresh';
import { useMasterIdentityPrivilegedMutations } from './useMasterIdentityPrivilegedMutations';

describe('useMasterIdentityPrivilegedMutations', () => {
  const baseOp = {
    kind: 'create' as const,
    action: MASTER_IDENTITY_STEP_UP_ACTION,
    dialogGeneration: 1,
    operationKey: 'op-key-1',
    onboardingMode: 'identity' as const,
    payload: { email: 'a@b.test', idempotencyKey: 'op-key-1' },
  };

  const authUser: AuthUser = {
    id: 'u1',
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
    setAuth(buildSyntheticAccessJwt('u1', 'fam-test'), authUser);
  });

  it('retains pending on STEP_UP_REQUIRED and retries with frozen op', async () => {
    const onSuccess = vi.fn();
    const executeSpy = vi
      .spyOn(admission, 'executeIdentityPrivilegedMutation')
      .mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'))
      .mockResolvedValueOnce({ user: { id: 'u1' } });

    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());

    await expect(
      result.current.runWithStepUp({
        op: baseOp,
        assertStillAdmitted: () => true,
        onSuccess,
      }),
    ).rejects.toThrow('STEP_UP_REQUIRED');

    expect(result.current.hasPending()).toBe(true);
    expect(executeSpy).toHaveBeenCalledWith(
      expect.objectContaining({ operationKey: 'op-key-1', payload: expect.objectContaining({ email: 'a@b.test' }) }),
    );

    const dialogGen = onMfaStepUpDialogOpened();
    const challengeGen = beginMfaStepUpChallengeAttempt();
    const rotated = buildSyntheticAccessJwt('u1', 'fam-test', 'rot');
    admitMfaStepUpChallengeCompletion({
      challengeGeneration: challengeGen,
      dialogGenerationAtOpen: dialogGen,
      stepUpToken: 'grant-1',
      accessToken: rotated,
      user: authUser,
    });
    setAuth(rotated, authUser);
    await act(async () => {
      const retried = await result.current.retryPendingAfterStepUp();
      expect(retried).toBe(true);
    });

    expect(executeSpy).toHaveBeenCalledTimes(2);
    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(result.current.hasPending()).toBe(false);
  });

  it('returns stable hook API identity across parent rerenders', () => {
    const { result, rerender } = renderHook(() => useMasterIdentityPrivilegedMutations());
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });

  it('rejects step-up retry when auth dispatch changes without grant', async () => {
    vi.spyOn(admission, 'executeIdentityPrivilegedMutation').mockRejectedValueOnce(
      new Error('[STEP_UP_REQUIRED] MFA'),
    );
    const allows = vi
      .spyOn(transport, 'authDispatchIdentityAllowsStepUpRetry')
      .mockReturnValueOnce(true)
      .mockReturnValue(false);

    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({
        op: baseOp,
        assertStillAdmitted: () => true,
      }),
    ).rejects.toThrow('STEP_UP_REQUIRED');

    await expect(result.current.retryPendingAfterStepUp()).rejects.toThrow('IDENTITY_AUTH_DISPATCH_CHANGED');
    allows.mockRestore();
  });

  it('does not retain pending when STEP_UP_REQUIRED arrives after auth dispatch changes', async () => {
    vi.spyOn(admission, 'executeIdentityPrivilegedMutation').mockRejectedValueOnce(
      new Error('[STEP_UP_REQUIRED] MFA'),
    );
    vi.spyOn(transport, 'authDispatchIdentityUnchanged').mockReturnValueOnce(true).mockReturnValue(false);

    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());

    await expect(
      result.current.runWithStepUp({
        op: baseOp,
        assertStillAdmitted: () => true,
      }),
    ).rejects.toThrow('STEP_UP_REQUIRED');

    expect(result.current.hasPending()).toBe(false);
  });

  it('retains STEP_UP pending after dispatch when admission invalidates before retain decision', async () => {
    vi.spyOn(admission, 'executeIdentityPrivilegedMutation').mockRejectedValueOnce(
      new Error('[STEP_UP_REQUIRED] MFA'),
    );
    const assertStillAdmitted = vi.fn().mockReturnValueOnce(true).mockReturnValue(false);

    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());

    await expect(
      result.current.runWithStepUp({
        op: baseOp,
        assertStillAdmitted,
      }),
    ).rejects.toThrow('STEP_UP_REQUIRED');

    expect(result.current.hasPending()).toBe(true);
    expect(result.current.getPendingRetentionKind()).toBe('STEP_UP');
  });

  it('rejects stale admission before API call on retry', async () => {
    const executeSpy = vi
      .spyOn(admission, 'executeIdentityPrivilegedMutation')
      .mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'));

    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    let admit = true;
    const onSuccess = vi.fn();

    await expect(
      result.current.runWithStepUp({
        op: baseOp,
        assertStillAdmitted: () => admit,
        onSuccess,
      }),
    ).rejects.toThrow('STEP_UP_REQUIRED');

    admit = false;
    await expect(result.current.retryPendingAfterStepUp()).rejects.toThrow('IDENTITY_ADMISSION_STALE');
    expect(executeSpy).toHaveBeenCalledTimes(1);
    expect(onSuccess).not.toHaveBeenCalled();
    expect(result.current.hasPending()).toBe(false);
  });
});