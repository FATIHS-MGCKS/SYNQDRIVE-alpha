// @vitest-environment happy-dom
import { act } from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook } from '../../test/renderHook';
import * as stepUpScope from '../master-step-up-retry-scope';
import * as transport from '../../lib/auth-api-transport';
import * as mfaAdmission from '../../lib/mfa-step-up-admission';
import { useMasterIdentityPrivilegedMutations } from './useMasterIdentityPrivilegedMutations';
import {
  assertGovernedDeletionDispatchAllowed,
  getUnresolvedGovernedDeletion,
  resetGovernedDeletionUnresolvedStoreForTests,
} from './governed-deletion-unresolved-store';

const deleteUser = vi.hoisted(() => vi.fn());

vi.mock('../../lib/api', async (importOriginal) => {
  const mod = await importOriginal<typeof import('../../lib/api')>();
  return {
    ...mod,
    api: {
      ...mod.api,
      users: {
        ...mod.api.users,
        delete: (userId: string, reason?: string) => deleteUser(userId, reason),
      },
    },
  };
});

describe('R04 governed deletion (mutation router → API)', () => {
  const deleteOp = {
    kind: 'user-delete' as const,
    action: 'PRIVACY_DATA_DELETION' as const,
    drawerGeneration: 1,
    userId: 'user-del',
    operationKey: 'del-op-1',
    payload: { reason: 'Governed deletion with step-up' },
  };

  const baseIdentity = {
    sessionEpoch: 7,
    accessToken: 'access-original',
    principalId: 'admin-principal',
    tokenFamily: 'family-1',
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    deleteUser.mockReset();
    resetGovernedDeletionUnresolvedStoreForTests();
    stepUpScope.resetMasterStepUpRetryScopeForTests();
    mfaAdmission.resetMfaStepUpAdmissionForTests();
    vi.spyOn(transport, 'captureAuthRequestDispatchIdentity').mockReturnValue(baseIdentity);
    vi.spyOn(transport, 'authDispatchIdentityUnchanged').mockReturnValue(true);
    vi.spyOn(transport, 'authDispatchIdentityAllowsStepUpRetry').mockImplementation((stored) => {
      const current = transport.captureAuthRequestDispatchIdentity();
      return (
        stored.sessionEpoch === current.sessionEpoch &&
        stored.principalId === current.principalId &&
        stored.tokenFamily === current.tokenFamily
      );
    });
  });

  it('D13/R04: STEP_UP then success dispatches PRIVACY_DATA_DELETION with same reason', async () => {
    deleteUser
      .mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'))
      .mockResolvedValueOnce({ ok: true });
    vi.spyOn(transport, 'captureAuthRequestDispatchIdentity')
      .mockReturnValueOnce(baseIdentity)
      .mockReturnValue({ ...baseIdentity, accessToken: 'access-after-mfa' });

    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: deleteOp, assertStillAdmitted: () => true, allowAmbiguousRetry: false }),
    ).rejects.toThrow('STEP_UP_REQUIRED');

    await act(async () => {
      await result.current.retryPendingAfterStepUp();
    });

    expect(deleteUser).toHaveBeenCalledTimes(2);
    expect(deleteUser).toHaveBeenLastCalledWith('user-del', 'Governed deletion with step-up');
  });

  it('D01/R04: initial delete dispatch rejected at step-up without API success', async () => {
    deleteUser.mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'));
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: deleteOp, assertStillAdmitted: () => true, allowAmbiguousRetry: false }),
    ).rejects.toThrow('STEP_UP_REQUIRED');
    expect(deleteUser).toHaveBeenCalledTimes(1);
    expect(result.current.getPendingRetentionKind()).toBe('STEP_UP');
  });

  it('D08/R04: unrelated MFA step-up retry does not replay ambiguous deletion', async () => {
    deleteUser.mockRejectedValueOnce(new Error('API error 503'));
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: deleteOp, assertStillAdmitted: () => true, allowAmbiguousRetry: false }),
    ).rejects.toThrow('API error 503');
    expect(await result.current.retryPendingAfterStepUp()).toBe(false);
    expect(getUnresolvedGovernedDeletion('user-del')?.operationKey).toBe('del-op-1');
  });

  it('D11/R04: refresh failure after successful delete does not retain pending or auto-retry', async () => {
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
    expect(onSuccess).toHaveBeenCalled();
    expect(result.current.hasPending()).toBe(false);
    expect(await result.current.retryPendingAfterStepUp()).toBe(false);
    expect(await result.current.retryPendingAfterAmbiguousTransport()).toBe(false);
    expect(deleteUser).toHaveBeenCalledTimes(1);
  });

  it('D14/R04: unresolved blocks direct second runWithStepUp', async () => {
    deleteUser.mockRejectedValueOnce(new Error('API error 503'));
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: deleteOp, assertStillAdmitted: () => true, allowAmbiguousRetry: false }),
    ).rejects.toThrow('API error 503');
    expect(() => assertGovernedDeletionDispatchAllowed('user-del')).toThrow('USER_DELETION_OUTCOME_UNRESOLVED');
    await expect(
      result.current.runWithStepUp({ op: deleteOp, assertStillAdmitted: () => true, allowAmbiguousRetry: false }),
    ).rejects.toThrow('USER_DELETION_OUTCOME_UNRESOLVED');
    expect(deleteUser).toHaveBeenCalledTimes(1);
    expect(getUnresolvedGovernedDeletion('user-del')?.operationKey).toBe('del-op-1');
  });
});