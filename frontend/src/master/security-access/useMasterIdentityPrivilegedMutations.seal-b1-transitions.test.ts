// @vitest-environment happy-dom
import { act } from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook } from '../../test/renderHook';
import * as governanceAdmission from './master-security-governance-admission';
import * as stepUpScope from '../master-step-up-retry-scope';
import * as transport from '../../lib/auth-api-transport';
import { useMasterIdentityPrivilegedMutations } from './useMasterIdentityPrivilegedMutations';
import {
  getUnresolvedGovernedDeletion,
  resetGovernedDeletionUnresolvedStoreForTests,
} from './governed-deletion-unresolved-store';

describe('SEAL-B1 privileged executor transitions (T01–T12)', () => {
  const baseGovOp = {
    kind: 'mfa-reset' as const,
    action: 'MFA_RESET_OTHER_USER' as const,
    drawerGeneration: 1,
    userId: 'user-1',
    operationKey: 'op-a',
    payload: { reason: 'Governed reset for evidence', idempotencyKey: 'op-a' },
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    resetGovernedDeletionUnresolvedStoreForTests();
    stepUpScope.resetMasterStepUpRetryScopeForTests();
    vi.spyOn(transport, 'captureAuthRequestDispatchIdentity').mockReturnValue({
      sessionEpoch: 1,
      accessToken: 'access-token',
      principalId: 'principal-1',
      tokenFamily: 'family-1',
    });
    vi.spyOn(transport, 'authDispatchIdentityUnchanged').mockReturnValue(true);
    vi.spyOn(transport, 'authDispatchIdentityAllowsStepUpRetry').mockReturnValue(true);
    vi.spyOn(transport, 'authDispatchIdentityAllowsAmbiguousRetry').mockReturnValue(true);
  });

  it('T01/T02/T10: initial STEP_UP retains pending; second initial rejected', async () => {
    vi.spyOn(governanceAdmission, 'executeSecurityPrivilegedMutation').mockRejectedValueOnce(
      new Error('[STEP_UP_REQUIRED] MFA'),
    );
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: baseGovOp, assertStillAdmitted: () => true }),
    ).rejects.toThrow('STEP_UP_REQUIRED');
    expect(result.current.getPendingRetentionKind()).toBe('STEP_UP');
    await expect(
      result.current.runWithStepUp({
        op: { ...baseGovOp, operationKey: 'op-b', payload: { ...baseGovOp.payload, idempotencyKey: 'op-b' } },
        assertStillAdmitted: () => true,
      }),
    ).rejects.toThrow('IDENTITY_MUTATION_PENDING_UNRESOLVED');
  });

  it('T02: initial ambiguous transport retains AMBIGUOUS without step-up owner', async () => {
    const claimSpy = vi.spyOn(stepUpScope, 'claimMasterStepUpRetryOwner');
    vi.spyOn(governanceAdmission, 'executeSecurityPrivilegedMutation').mockRejectedValueOnce(
      new Error('API error 503'),
    );
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: baseGovOp, assertStillAdmitted: () => true }),
    ).rejects.toThrow('API error 503');
    expect(result.current.getPendingRetentionKind()).toBe('AMBIGUOUS_TRANSPORT');
    expect(claimSpy).not.toHaveBeenCalled();
  });

  it('T03: step-up retry then ambiguous updates retention to AMBIGUOUS_OUTCOME', async () => {
    const execute = vi
      .spyOn(governanceAdmission, 'executeSecurityPrivilegedMutation')
      .mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'))
      .mockRejectedValueOnce(new Error('API error 503'));
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: baseGovOp, assertStillAdmitted: () => true }),
    ).rejects.toThrow('STEP_UP_REQUIRED');
    await act(async () => {
      await expect(result.current.retryPendingAfterStepUp()).rejects.toThrow('API error 503');
    });
    expect(result.current.getPendingRetentionKind()).toBe('AMBIGUOUS_TRANSPORT');
    expect(execute).toHaveBeenCalledTimes(2);
  });

  it('T04: ambiguous retry then STEP_UP_REQUIRED updates retention', async () => {
    const execute = vi
      .spyOn(governanceAdmission, 'executeSecurityPrivilegedMutation')
      .mockRejectedValueOnce(new Error('API error 503'))
      .mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'));
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: baseGovOp, assertStillAdmitted: () => true }),
    ).rejects.toThrow('API error 503');
    await act(async () => {
      await expect(result.current.retryPendingAfterAmbiguousTransport()).rejects.toThrow('STEP_UP_REQUIRED');
    });
    expect(result.current.getPendingRetentionKind()).toBe('STEP_UP');
    expect(execute).toHaveBeenLastCalledWith(
      expect.objectContaining({ operationKey: 'op-a', payload: expect.objectContaining({ idempotencyKey: 'op-a' }) }),
    );
  });

  it('T06: step-up retry definitive failure clears pending', async () => {
    vi.spyOn(governanceAdmission, 'executeSecurityPrivilegedMutation')
      .mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'))
      .mockRejectedValueOnce(new Error('[USER_DELETION_BLOCKED] API error 400'));
    const deleteOp = {
      kind: 'user-delete' as const,
      action: 'PRIVACY_DATA_DELETION' as const,
      drawerGeneration: 1,
      userId: 'user-1',
      operationKey: 'del-1',
      payload: { reason: 'Governed' },
    };
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({
        op: baseGovOp,
        assertStillAdmitted: () => true,
      }),
    ).rejects.toThrow('STEP_UP_REQUIRED');
    await act(async () => {
      await expect(result.current.retryPendingAfterStepUp()).rejects.toThrow('USER_DELETION_BLOCKED');
    });
    expect(result.current.hasPending()).toBe(false);
    void deleteOp;
  });

  it('T07: ambiguous-retry definitive conflict clears pending', async () => {
    vi.spyOn(governanceAdmission, 'executeSecurityPrivilegedMutation')
      .mockRejectedValueOnce(new Error('API error 503'))
      .mockRejectedValueOnce(new Error('[USER_DELETION_BLOCKED] API error 400'));
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: baseGovOp, assertStillAdmitted: () => true }),
    ).rejects.toThrow('API error 503');
    await act(async () => {
      await expect(result.current.retryPendingAfterAmbiguousTransport()).rejects.toThrow('USER_DELETION_BLOCKED');
    });
    expect(result.current.hasPending()).toBe(false);
  });

  it('T08: success clears pending even if refresh callback throws', async () => {
    const onSuccess = vi.fn().mockRejectedValue(new Error('refresh fail'));
    vi.spyOn(governanceAdmission, 'executeSecurityPrivilegedMutation').mockResolvedValueOnce({});
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await act(async () => {
      await result.current.runWithStepUp({
        op: baseGovOp,
        assertStillAdmitted: () => true,
        onSuccess,
      });
    });
    expect(onSuccess).toHaveBeenCalled();
    expect(result.current.hasPending()).toBe(false);
  });

  it('T09: unrelated MFA step-up retry does not replay ambiguous pending', async () => {
    vi.spyOn(governanceAdmission, 'executeSecurityPrivilegedMutation').mockRejectedValueOnce(
      new Error('API error 503'),
    );
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: baseGovOp, assertStillAdmitted: () => true }),
    ).rejects.toThrow('API error 503');
    const retried = await result.current.retryPendingAfterStepUp();
    expect(retried).toBe(false);
    expect(result.current.getPendingRetentionKind()).toBe('AMBIGUOUS_TRANSPORT');
  });

  it('T05: repeated ambiguous retry retains same operation key', async () => {
    const execute = vi
      .spyOn(governanceAdmission, 'executeSecurityPrivilegedMutation')
      .mockRejectedValueOnce(new Error('API error 503'))
      .mockRejectedValueOnce(new Error('API error 502'));
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: baseGovOp, assertStillAdmitted: () => true }),
    ).rejects.toThrow('API error 503');
    await act(async () => {
      await expect(result.current.retryPendingAfterAmbiguousTransport()).rejects.toThrow('API error 502');
    });
    expect(result.current.getPendingRetentionKind()).toBe('AMBIGUOUS_TRANSPORT');
    expect(result.current.getPendingOp()?.operationKey).toBe('op-a');
    expect(execute).toHaveBeenCalledTimes(2);
  });

  it('T12: auth dispatch identity change on ambiguous retry clears without second dispatch', async () => {
    vi.spyOn(governanceAdmission, 'executeSecurityPrivilegedMutation').mockRejectedValueOnce(
      new Error('API error 503'),
    );
    const allowAmbiguous = vi.spyOn(transport, 'authDispatchIdentityAllowsAmbiguousRetry');
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: baseGovOp, assertStillAdmitted: () => true }),
    ).rejects.toThrow('API error 503');
    allowAmbiguous.mockReturnValue(false);
    await expect(result.current.retryPendingAfterAmbiguousTransport()).rejects.toThrow(
      'IDENTITY_AUTH_DISPATCH_CHANGED',
    );
    expect(result.current.hasPending()).toBe(false);
  });

  it('D09/T07-delete: user-delete ambiguous records unresolved and blocks ambiguous replay helper', async () => {
    const execute = vi.spyOn(governanceAdmission, 'executeSecurityPrivilegedMutation').mockImplementation(
      async (op) => {
        if (op.kind === 'user-delete') throw new Error('API error 503');
        return {};
      },
    );
    const deleteOp = {
      kind: 'user-delete' as const,
      action: 'PRIVACY_DATA_DELETION' as const,
      drawerGeneration: 1,
      userId: 'user-del',
      operationKey: 'del-op',
      payload: { reason: 'Governed deletion reason' },
    };
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({
        op: deleteOp,
        assertStillAdmitted: () => true,
        allowAmbiguousRetry: false,
      }),
    ).rejects.toThrow('API error 503');
    expect(result.current.hasPending()).toBe(false);
    expect(getUnresolvedGovernedDeletion('user-del')).toBeTruthy();
    expect(await result.current.retryPendingAfterAmbiguousTransport()).toBe(false);
    void execute;
  });

  it('stale admission on step-up retry clears pending without second dispatch', async () => {
    const execute = vi
      .spyOn(governanceAdmission, 'executeSecurityPrivilegedMutation')
      .mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'));
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    let admit = true;
    await expect(
      result.current.runWithStepUp({
        op: baseGovOp,
        assertStillAdmitted: () => admit,
      }),
    ).rejects.toThrow('STEP_UP_REQUIRED');
    admit = false;
    await expect(result.current.retryPendingAfterStepUp()).rejects.toThrow('IDENTITY_ADMISSION_STALE');
    expect(execute).toHaveBeenCalledTimes(1);
    expect(result.current.hasPending()).toBe(false);
  });
});