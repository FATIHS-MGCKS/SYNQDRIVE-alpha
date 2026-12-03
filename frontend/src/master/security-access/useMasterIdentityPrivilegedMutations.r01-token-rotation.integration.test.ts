// @vitest-environment happy-dom
import { act } from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook } from '../../test/renderHook';
import * as governanceAdmission from './master-security-governance-admission';
import {
  admitMfaStepUpChallengeCompletion,
  beginMfaStepUpChallengeAttempt,
  onMfaStepUpDialogOpened,
  resetMfaStepUpAdmissionForTests,
} from '../../lib/mfa-step-up-admission';
import { buildSyntheticAccessJwt } from '../../lib/access-jwt-claims';
import { setAuth, type AuthUser } from '../../lib/auth';
import { beginAuthenticatedSession } from '../../lib/auth-session-refresh';
import { setStepUpToken } from '../../lib/mfa';
import { useMasterIdentityPrivilegedMutations } from './useMasterIdentityPrivilegedMutations';

describe('R01 token rotation integration (real continuity)', () => {
  const baseOp = {
    kind: 'mfa-reset' as const,
    action: 'MFA_RESET_OTHER_USER' as const,
    drawerGeneration: 1,
    userId: 'target-1',
    operationKey: 'op-rotate-1',
    payload: { reason: 'Governed MFA reset path', idempotencyKey: 'op-rotate-1' },
  };
  const authUser: AuthUser = {
    id: 'admin-1',
    email: 'a@b.test',
    name: 'Admin',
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
    setAuth(buildSyntheticAccessJwt('admin-1', 'fam-r01', 't0'), authUser);
  });

  it('R01 sequence: MFA admit → step-up ambiguous → ambiguous retry → step-up → success', async () => {
    const execute = vi
      .spyOn(governanceAdmission, 'executeSecurityPrivilegedMutation')
      .mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'))
      .mockRejectedValueOnce(new Error('API error 503'))
      .mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'))
      .mockResolvedValueOnce({ ok: true });

    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: baseOp, assertStillAdmitted: () => true }),
    ).rejects.toThrow('STEP_UP_REQUIRED');

    const dialogGen = onMfaStepUpDialogOpened();
    const challengeGen = beginMfaStepUpChallengeAttempt();
    const rotated = buildSyntheticAccessJwt('admin-1', 'fam-r01', 'after-mfa');
    admitMfaStepUpChallengeCompletion({
      challengeGeneration: challengeGen,
      dialogGenerationAtOpen: dialogGen,
      stepUpToken: 'grant-r01',
      accessToken: rotated,
      user: authUser,
    });
    setAuth(rotated, authUser);
    setStepUpToken('grant-r01');

    await act(async () => {
      await expect(result.current.retryPendingAfterStepUp()).rejects.toThrow('API error 503');
    });
    expect(result.current.getPendingRetentionKind()).toBe('AMBIGUOUS_TRANSPORT');
    expect(result.current.getPendingOp()?.operationKey).toBe('op-rotate-1');

    await act(async () => {
      await expect(result.current.retryPendingAfterAmbiguousTransport()).rejects.toThrow('STEP_UP_REQUIRED');
    });
    expect(result.current.getPendingRetentionKind()).toBe('STEP_UP');

    await act(async () => {
      const ok = await result.current.retryPendingAfterStepUp();
      expect(ok).toBe(true);
    });

    expect(execute).toHaveBeenCalledTimes(4);
    expect(result.current.hasPending()).toBe(false);
  });
});