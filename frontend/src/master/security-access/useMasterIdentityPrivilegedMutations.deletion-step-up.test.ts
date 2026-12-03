// @vitest-environment happy-dom
import { act } from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook } from '../../test/renderHook';
import * as stepUpScope from '../master-step-up-retry-scope';
import * as transport from '../../lib/auth-api-transport';
import * as mfaAdmission from '../../lib/mfa-step-up-admission';
import * as governanceAdmission from './master-security-governance-admission';
import { useMasterIdentityPrivilegedMutations } from './useMasterIdentityPrivilegedMutations';
import {
  assertGovernedDeletionDispatchAllowed,
  getUnresolvedGovernedDeletion,
  resetGovernedDeletionUnresolvedStoreForTests,
} from './governed-deletion-unresolved-store';

const deleteUser = vi.fn();

describe('F26 governed deletion step-up (mutation router → API)', () => {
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
    vi.spyOn(governanceAdmission, 'executeSecurityPrivilegedMutation').mockImplementation(async (op) => {
      if (op.kind === 'user-delete') {
        await deleteUser(op.userId, op.payload.reason);
        return {};
      }
      throw new Error(`unexpected op ${op.kind}`);
    });
    vi.spyOn(transport, 'authDispatchIdentityAllowsStepUpRetry').mockImplementation((stored) => {
      const current = transport.captureAuthRequestDispatchIdentity();
      return (
        stored.sessionEpoch === current.sessionEpoch &&
        stored.principalId === current.principalId &&
        stored.tokenFamily === current.tokenFamily
      );
    });
  });

  it('F26-A/B/C/D: STEP_UP_REQUIRED then admitted retry dispatches same delete envelope', async () => {
    deleteUser
      .mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'))
      .mockResolvedValueOnce({ ok: true });
    vi.spyOn(transport, 'captureAuthRequestDispatchIdentity')
      .mockReturnValueOnce(baseIdentity)
      .mockReturnValue({
        ...baseIdentity,
        accessToken: 'access-after-mfa',
      });

    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: deleteOp, assertStillAdmitted: () => true, allowAmbiguousRetry: false }),
    ).rejects.toThrow('STEP_UP_REQUIRED');

    await act(async () => {
      await result.current.retryPendingAfterStepUp();
    });

    expect(deleteUser).toHaveBeenCalledTimes(2);
    expect(deleteUser).toHaveBeenLastCalledWith('user-del', 'Governed deletion with step-up');
    expect(result.current.hasPending()).toBe(false);
  });

  it('F26-E: step-up retry with stale admission does not dispatch delete', async () => {
    deleteUser.mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'));
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    let admit = true;
    await expect(
      result.current.runWithStepUp({
        op: deleteOp,
        assertStillAdmitted: () => admit,
        allowAmbiguousRetry: false,
      }),
    ).rejects.toThrow('STEP_UP_REQUIRED');
    admit = false;
    await expect(result.current.retryPendingAfterStepUp()).rejects.toThrow('IDENTITY_ADMISSION_STALE');
    expect(deleteUser).toHaveBeenCalledTimes(1);
  });

  it('F26-F/G/H: step-up retry ambiguous records unresolved; no ambiguous replay; admission blocks', async () => {
    deleteUser
      .mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'))
      .mockRejectedValueOnce(new Error('API error 503'));
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: deleteOp, assertStillAdmitted: () => true, allowAmbiguousRetry: false }),
    ).rejects.toThrow('STEP_UP_REQUIRED');
    await act(async () => {
      await expect(result.current.retryPendingAfterStepUp()).rejects.toThrow('API error 503');
    });
    expect(getUnresolvedGovernedDeletion('user-del')?.operationKey).toBe('del-op-1');
    expect(await result.current.retryPendingAfterAmbiguousTransport()).toBe(false);
    expect(() => assertGovernedDeletionDispatchAllowed('user-del')).toThrow('USER_DELETION_OUTCOME_UNRESOLVED');
    expect(deleteUser).toHaveBeenCalledTimes(2);
  });
});