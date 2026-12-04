// @vitest-environment happy-dom
import { act } from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook } from '../../test/renderHook';
import * as stepUpScope from '../master-step-up-retry-scope';
import * as transport from '../../lib/auth-api-transport';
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
import {
  assertGovernedDeletionDispatchAllowed,
  getUnresolvedGovernedDeletion,
  resetGovernedDeletionUnresolvedStoreForTests,
} from './governed-deletion-unresolved-store';
import { applyMasterStepUpOriginInvalidated } from '../master-app-mfa-lifecycle';

const resetUserMfa = vi.hoisted(() => vi.fn());
const deleteUser = vi.hoisted(() => vi.fn());
const changeMembershipRole = vi.hoisted(() => vi.fn());

vi.mock('../../lib/api', async (importOriginal) => {
  const mod = await importOriginal<typeof import('../../lib/api')>();
  return {
    ...mod,
    api: {
      ...mod.api,
      admin: {
        ...mod.api.admin,
        securityAccess: {
          ...mod.api.admin.securityAccess,
          resetUserMfa: (...args: unknown[]) => resetUserMfa(...args),
          changeMembershipRole: (...args: unknown[]) => changeMembershipRole(...args),
        },
      },
      users: {
        ...mod.api.users,
        delete: (...args: unknown[]) => deleteUser(...args),
      },
    },
  };
});

describe('Harness A — real executor + governance router (API boundary only)', () => {
  const baseOp = {
    kind: 'mfa-reset' as const,
    action: 'MFA_RESET_OTHER_USER' as const,
    drawerGeneration: 1,
    userId: 'user-target',
    operationKey: 'op-harness-a',
    payload: { reason: 'Harness A governed reset', idempotencyKey: 'op-harness-a' },
  };
  const deleteOp = {
    kind: 'user-delete' as const,
    action: 'PRIVACY_DATA_DELETION' as const,
    drawerGeneration: 1,
    userId: 'user-del',
    operationKey: 'del-harness',
    payload: { reason: 'Harness delete' },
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
    resetUserMfa.mockReset();
    deleteUser.mockReset();
    resetGovernedDeletionUnresolvedStoreForTests();
    stepUpScope.resetMasterStepUpRetryScopeForTests();
    resetMfaStepUpAdmissionForTests();
    localStorage.clear();
    beginAuthenticatedSession();
    setAuth(buildSyntheticAccessJwt('admin-1', 'fam-a', 't0'), authUser);
    vi.spyOn(transport, 'captureAuthRequestDispatchIdentity').mockImplementation(() => {
      const token = localStorage.getItem('synqdrive_access_token') ?? 'access-token';
      return {
        sessionEpoch: 1,
        accessToken: token,
        principalId: 'admin-1',
        tokenFamily: 'fam-a',
      };
    });
    vi.spyOn(transport, 'authDispatchIdentityUnchanged').mockReturnValue(true);
    vi.spyOn(transport, 'authDispatchIdentityAllowsStepUpRetry').mockImplementation((stored) => {
      const current = transport.captureAuthRequestDispatchIdentity();
      return (
        stored.sessionEpoch === current.sessionEpoch &&
        stored.principalId === current.principalId &&
        stored.tokenFamily === current.tokenFamily
      );
    });
    vi.spyOn(transport, 'authDispatchIdentityAllowsAmbiguousRetry').mockImplementation((stored) => {
      const current = transport.captureAuthRequestDispatchIdentity();
      return (
        stored.sessionEpoch === current.sessionEpoch &&
        stored.principalId === current.principalId &&
        stored.tokenFamily === current.tokenFamily
      );
    });
  });

  function completeFreshMfaChallenge(): void {
    const dialogGen = onMfaStepUpDialogOpened();
    const challengeGen = beginMfaStepUpChallengeAttempt();
    const rotated = buildSyntheticAccessJwt('admin-1', 'fam-a', `mfa-${Date.now()}`);
    admitMfaStepUpChallengeCompletion({
      challengeGeneration: challengeGen,
      dialogGenerationAtOpen: dialogGen,
      stepUpToken: 'grant',
      accessToken: rotated,
      user: authUser,
    });
    setAuth(rotated, authUser);
    setStepUpToken('grant');
  }

  it('A01: step-up → ambiguous → ambiguous → new step-up with rotated token → success', async () => {
    resetUserMfa
      .mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'))
      .mockRejectedValueOnce(new Error('API error 503'))
      .mockRejectedValueOnce(new Error('API error 502'))
      .mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'))
      .mockResolvedValueOnce({ ok: true });

    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: baseOp, assertStillAdmitted: () => true }),
    ).rejects.toThrow('STEP_UP_REQUIRED');

    completeFreshMfaChallenge();
    await act(async () => {
      await expect(result.current.retryPendingAfterStepUp()).rejects.toThrow('API error 503');
    });
    expect(result.current.getPendingRetentionKind()).toBe('AMBIGUOUS_TRANSPORT');

    await act(async () => {
      await expect(result.current.retryPendingAfterAmbiguousTransport()).rejects.toThrow('API error 502');
    });
    expect(result.current.getPendingRetentionKind()).toBe('AMBIGUOUS_TRANSPORT');
    expect(result.current.getPendingOp()?.operationKey).toBe('op-harness-a');

    await act(async () => {
      await expect(result.current.retryPendingAfterAmbiguousTransport()).rejects.toThrow('STEP_UP_REQUIRED');
    });
    completeFreshMfaChallenge();
    await act(async () => {
      expect(await result.current.retryPendingAfterStepUp()).toBe(true);
    });

    expect(resetUserMfa).toHaveBeenCalledTimes(5);
    expect(resetUserMfa.mock.calls[3][0]).toBe('user-target');
    expect(resetUserMfa.mock.calls[3][1]).toEqual(baseOp.payload);
    expect(result.current.hasPending()).toBe(false);
  });

  it('A02: ambiguous pending survives dialog-origin invalidation', async () => {
    resetUserMfa.mockRejectedValueOnce(new Error('API error 503'));
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: baseOp, assertStillAdmitted: () => true }),
    ).rejects.toThrow('API error 503');
    expect(result.current.getPendingRetentionKind()).toBe('AMBIGUOUS_TRANSPORT');
    applyMasterStepUpOriginInvalidated();
    expect(result.current.getPendingRetentionKind()).toBe('AMBIGUOUS_TRANSPORT');
    expect(resetUserMfa).toHaveBeenCalledTimes(1);
  });

  it('A03: closing origin clears only undispatched STEP_UP, not dispatched ambiguous', async () => {
    resetUserMfa.mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'));
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: baseOp, assertStillAdmitted: () => true }),
    ).rejects.toThrow('STEP_UP_REQUIRED');
    expect(resetUserMfa).toHaveBeenCalledTimes(1);
    result.current.clearPendingIf((op) => op.kind === 'mfa-reset');
    expect(result.current.hasPending()).toBe(false);
    expect(resetUserMfa).toHaveBeenCalledTimes(1);
  });

  it('A04: refused identity owner does not release org-iam ownership', async () => {
    stepUpScope.claimMasterStepUpRetryOwner('org-iam');
    resetUserMfa.mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'));
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: baseOp, assertStillAdmitted: () => true }),
    ).rejects.toThrow('IDENTITY_STEP_UP_OWNER_CONFLICT');
    expect(stepUpScope.getMasterStepUpRetryOwner()).toBe('org-iam');
    expect(result.current.hasPending()).toBe(false);
    expect(resetUserMfa).toHaveBeenCalledTimes(1);
  });

  it('A05: step-up retry ignores substituted op via direct runWithStepUp', async () => {
    resetUserMfa.mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'));
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: baseOp, assertStillAdmitted: () => true }),
    ).rejects.toThrow('STEP_UP_REQUIRED');
    await act(async () => {
      await expect(
        result.current.runWithStepUp({
          op: {
            ...baseOp,
            userId: 'wrong-user',
            operationKey: 'wrong-key',
            payload: { reason: 'wrong', idempotencyKey: 'wrong' },
          },
          assertStillAdmitted: () => true,
          isStepUpRetry: true,
        }),
      ).rejects.toThrow('IDENTITY_RETRY_USE_PENDING_METHOD');
    });
    expect(resetUserMfa).toHaveBeenCalledTimes(1);
  });

  it('A05b: step-up retry dispatches only stored envelope target and payload', async () => {
    resetUserMfa
      .mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'))
      .mockResolvedValueOnce({ ok: true });
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: baseOp, assertStillAdmitted: () => true }),
    ).rejects.toThrow('STEP_UP_REQUIRED');
    completeFreshMfaChallenge();
    await act(async () => {
      await result.current.retryPendingAfterStepUp();
    });
    expect(resetUserMfa).toHaveBeenLastCalledWith('user-target', baseOp.payload);
  });

  it('A05c: retry success runs original onSuccess callback only', async () => {
    const originalOnSuccess = vi.fn().mockResolvedValue(undefined);
    const substituteOnSuccess = vi.fn();
    resetUserMfa
      .mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'))
      .mockResolvedValueOnce({ ok: true });
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({
        op: baseOp,
        assertStillAdmitted: () => true,
        onSuccess: originalOnSuccess,
      }),
    ).rejects.toThrow('STEP_UP_REQUIRED');
    completeFreshMfaChallenge();
    await act(async () => {
      await result.current.retryPendingAfterStepUp();
    });
    expect(originalOnSuccess).toHaveBeenCalledTimes(1);
    expect(substituteOnSuccess).not.toHaveBeenCalled();
  });

  it('A05d: deletion ambiguous cannot be retried via substituted allowAmbiguousRetry flag', async () => {
    deleteUser.mockRejectedValueOnce(new Error('API error 503'));
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({
        op: deleteOp,
        assertStillAdmitted: () => true,
        allowAmbiguousRetry: false,
      }),
    ).rejects.toThrow('API error 503');
    expect(await result.current.retryPendingAfterAmbiguousTransport()).toBe(false);
    expect(deleteUser).toHaveBeenCalledTimes(1);
    expect(getUnresolvedGovernedDeletion('user-del')).toBeTruthy();
  });

  it('A05e: ambiguous pending survives stale origin after in-flight transport failure', async () => {
    let admit = true;
    resetUserMfa.mockRejectedValueOnce(new Error('API error 503'));
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({
        op: baseOp,
        assertStillAdmitted: () => admit,
      }),
    ).rejects.toThrow('API error 503');
    admit = false;
    expect(result.current.getPendingRetentionKind()).toBe('AMBIGUOUS_TRANSPORT');
    expect(resetUserMfa).toHaveBeenCalledTimes(1);
  });

  it('A06: direct second deletion blocked while ambiguous unresolved', async () => {
    deleteUser.mockRejectedValueOnce(new Error('API error 503'));
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({
        op: deleteOp,
        assertStillAdmitted: () => true,
        allowAmbiguousRetry: false,
      }),
    ).rejects.toThrow('API error 503');
    expect(() => assertGovernedDeletionDispatchAllowed('user-del')).toThrow(
      'USER_DELETION_OUTCOME_UNRESOLVED',
    );
    await expect(
      result.current.runWithStepUp({
        op: deleteOp,
        assertStillAdmitted: () => true,
        allowAmbiguousRetry: false,
      }),
    ).rejects.toThrow('USER_DELETION_OUTCOME_UNRESOLVED');
    expect(deleteUser).toHaveBeenCalledTimes(1);
  });

  it('A07: mutation success with refresh failure does not replay', async () => {
    deleteUser.mockResolvedValueOnce({ ok: true });
    const onSuccess = vi.fn().mockRejectedValue(new Error('refresh fail'));
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await act(async () => {
      await result.current.runWithStepUp({
        op: deleteOp,
        assertStillAdmitted: () => true,
        allowAmbiguousRetry: false,
        onSuccess,
      });
    });
    expect(deleteUser).toHaveBeenCalledTimes(1);
    expect(await result.current.retryPendingAfterStepUp()).toBe(false);
    expect(deleteUser).toHaveBeenCalledTimes(1);
  });

  it('R05: concurrent step-up retries execute at most one API dispatch', async () => {
    resetUserMfa.mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'));
    let releaseRetry!: () => void;
    resetUserMfa.mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          releaseRetry = () => reject(new Error('[STEP_UP_REQUIRED] MFA'));
        }),
    );
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: baseOp, assertStillAdmitted: () => true }),
    ).rejects.toThrow('STEP_UP_REQUIRED');
    completeFreshMfaChallenge();
    await act(async () => {
      const first = result.current.retryPendingAfterStepUp();
      await Promise.resolve();
      await expect(result.current.retryPendingAfterStepUp()).rejects.toThrow('IDENTITY_MUTATION_IN_FLIGHT');
      releaseRetry();
      await expect(first).rejects.toThrow('STEP_UP_REQUIRED');
    });
    expect(resetUserMfa).toHaveBeenCalledTimes(2);
    expect(result.current.getPendingRetentionKind()).toBe('STEP_UP');
  });

  it('R05: concurrent ambiguous retries execute at most one in-flight API dispatch', async () => {
    resetUserMfa.mockRejectedValueOnce(new Error('API error 503'));
    let releaseRetry!: () => void;
    resetUserMfa.mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          releaseRetry = () => reject(new Error('API error 502'));
        }),
    );
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: baseOp, assertStillAdmitted: () => true }),
    ).rejects.toThrow('API error 503');
    await act(async () => {
      const first = result.current.retryPendingAfterAmbiguousTransport();
      await Promise.resolve();
      await expect(result.current.retryPendingAfterAmbiguousTransport()).rejects.toThrow(
        'IDENTITY_MUTATION_IN_FLIGHT',
      );
      releaseRetry();
      await expect(first).rejects.toThrow('API error 502');
    });
    expect(resetUserMfa).toHaveBeenCalledTimes(2);
    expect(result.current.getPendingRetentionKind()).toBe('AMBIGUOUS_TRANSPORT');
  });

  it('R06: stale step-up continuation retires pending so a new confirmation dispatches fresh identity', async () => {
    resetUserMfa
      .mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'))
      .mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'));
  const freshOp = {
    ...baseOp,
    operationKey: 'op-harness-a-fresh',
    payload: { reason: 'Fresh op', idempotencyKey: 'op-harness-a-fresh' },
  };
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    let admit = true;
    await expect(
      result.current.runWithStepUp({ op: baseOp, assertStillAdmitted: () => admit }),
    ).rejects.toThrow('STEP_UP_REQUIRED');
    admit = false;
    await expect(result.current.retryPendingAfterStepUp()).rejects.toThrow('IDENTITY_ADMISSION_STALE');
    expect(result.current.hasPending()).toBe(false);
    admit = true;
    await expect(
      result.current.runWithStepUp({ op: freshOp, assertStillAdmitted: () => admit }),
    ).rejects.toThrow('STEP_UP_REQUIRED');
    expect(resetUserMfa).toHaveBeenCalledTimes(2);
    expect(resetUserMfa.mock.calls[1][1]).toEqual(freshOp.payload);
  });

  it('R06: ambiguous-to-STEP_UP lineage keeps protected outcome on stale step-up retry', async () => {
    resetUserMfa
      .mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'))
      .mockRejectedValueOnce(new Error('API error 503'))
      .mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'));
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    let admit = true;
    await expect(
      result.current.runWithStepUp({ op: baseOp, assertStillAdmitted: () => admit }),
    ).rejects.toThrow('STEP_UP_REQUIRED');
    completeFreshMfaChallenge();
    await act(async () => {
      await expect(result.current.retryPendingAfterStepUp()).rejects.toThrow('API error 503');
    });
    expect(result.current.getPendingRetentionKind()).toBe('AMBIGUOUS_TRANSPORT');
    await act(async () => {
      await expect(result.current.retryPendingAfterAmbiguousTransport()).rejects.toThrow('STEP_UP_REQUIRED');
    });
    expect(result.current.getPendingRetentionKind()).toBe('STEP_UP');
    admit = false;
    await expect(result.current.retryPendingAfterStepUp()).rejects.toThrow('IDENTITY_ADMISSION_STALE');
    expect(resetUserMfa).toHaveBeenCalledTimes(3);
    expect(result.current.hasPending()).toBe(true);
    expect(result.current.getPendingOp()?.operationKey).toBe('op-harness-a');
  });

  it('R06: late ambiguous failure after origin closure remains protected', async () => {
    let admit = true;
    let releaseApi!: () => void;
    resetUserMfa.mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          releaseApi = () => reject(new Error('API error 503'));
        }),
    );
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    const runPromise = result.current.runWithStepUp({
      op: baseOp,
      assertStillAdmitted: () => admit,
    });
    admit = false;
    releaseApi();
    await expect(runPromise).rejects.toThrow('API error 503');
    expect(result.current.getPendingRetentionKind()).toBe('AMBIGUOUS_TRANSPORT');
    expect(resetUserMfa).toHaveBeenCalledTimes(1);
    applyMasterStepUpOriginInvalidated();
    expect(result.current.hasPending()).toBe(true);
  });

  it('R06 cancellation parity: pure STEP_UP clears via clearPending and clearPendingIf', async () => {
    resetUserMfa.mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'));
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: baseOp, assertStillAdmitted: () => true }),
    ).rejects.toThrow('STEP_UP_REQUIRED');
    expect(result.current.hasPending()).toBe(true);
    result.current.clearPending();
    expect(result.current.hasPending()).toBe(false);
    expect(resetUserMfa).toHaveBeenCalledTimes(1);

    resetUserMfa.mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'));
    await expect(
      result.current.runWithStepUp({ op: baseOp, assertStillAdmitted: () => true }),
    ).rejects.toThrow('STEP_UP_REQUIRED');
    result.current.clearPendingIf((op) => op.kind === 'mfa-reset');
    expect(result.current.hasPending()).toBe(false);
  });

  it('R06 cancellation parity: ambiguous→STEP_UP lineage survives clearPending, clearPendingIf, and blocks new op', async () => {
    resetUserMfa
      .mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'))
      .mockRejectedValueOnce(new Error('API error 503'))
      .mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'));
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: baseOp, assertStillAdmitted: () => true }),
    ).rejects.toThrow('STEP_UP_REQUIRED');
    completeFreshMfaChallenge();
    await act(async () => {
      await expect(result.current.retryPendingAfterStepUp()).rejects.toThrow('API error 503');
    });
    await act(async () => {
      await expect(result.current.retryPendingAfterAmbiguousTransport()).rejects.toThrow('STEP_UP_REQUIRED');
    });
    expect(result.current.getPendingRetentionKind()).toBe('STEP_UP');
    expect(result.current.hasAmbiguousOutcomeProtected()).toBe(true);
    const opKey = result.current.getPendingOp()?.operationKey;
    expect(opKey).toBe('op-harness-a');

    result.current.clearPending();
    expect(result.current.hasPending()).toBe(true);
    result.current.clearPendingIf((op) => op.kind === 'mfa-reset');
    expect(result.current.hasPending()).toBe(true);
    expect(result.current.getPendingOp()?.operationKey).toBe(opKey);
    expect(resetUserMfa).toHaveBeenCalledTimes(3);

    await expect(
      result.current.runWithStepUp({
        op: { ...baseOp, operationKey: 'overwrite', payload: { reason: 'x', idempotencyKey: 'overwrite' } },
        assertStillAdmitted: () => true,
      }),
    ).rejects.toThrow('IDENTITY_MUTATION_PENDING_UNRESOLVED');
    expect(resetUserMfa).toHaveBeenCalledTimes(3);
  });

  it('membership-role STEP_UP_REQUIRED retains pending via real router', async () => {
    changeMembershipRole.mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'));
    const roleOp = {
      kind: 'membership-role' as const,
      action: 'MASTER_USER_MANAGEMENT' as const,
      drawerGeneration: 1,
      userId: 'user-a',
      operationKey: 'mem-role-a',
      membershipId: 'mem-a',
      payload: { idempotencyKey: 'mem-role-a', organizationRoleId: 'role-1' },
    };
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: roleOp, assertStillAdmitted: () => true }),
    ).rejects.toThrow('STEP_UP_REQUIRED');
    expect(changeMembershipRole).toHaveBeenCalledTimes(1);
    expect(result.current.getPendingRetentionKind()).toBe('STEP_UP');
    expect(result.current.getPendingOp()?.operationKey).toBe('mem-role-a');
  });
});