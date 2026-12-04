// @vitest-environment happy-dom
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook } from '../../test/renderHook';
import * as governanceAdmission from './master-security-governance-admission';
import * as stepUpScope from '../master-step-up-retry-scope';
import * as transport from '../../lib/auth-api-transport';
import { useMasterIdentityPrivilegedMutations } from './useMasterIdentityPrivilegedMutations';

describe('useMasterIdentityPrivilegedMutations governance lifecycle (C01)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  const baseGovOp = {
    kind: 'mfa-reset' as const,
    action: 'MFA_RESET_OTHER_USER' as const,
    drawerGeneration: 1,
    userId: 'user-1',
    operationKey: 'op-a',
    payload: { reason: 'Governed reset for evidence', idempotencyKey: 'op-a' },
  };

  it('rejects a second initial operation while pending is unresolved', async () => {
    vi.spyOn(governanceAdmission, 'executeSecurityPrivilegedMutation').mockRejectedValueOnce(
      new Error('API error 503'),
    );
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());

    await expect(
      result.current.runWithStepUp({
        op: baseGovOp,
        assertStillAdmitted: () => true,
      }),
    ).rejects.toThrow('API error 503');
    expect(result.current.hasPending()).toBe(true);

    await expect(
      result.current.runWithStepUp({
        op: { ...baseGovOp, operationKey: 'op-b', payload: { ...baseGovOp.payload, idempotencyKey: 'op-b' } },
        assertStillAdmitted: () => true,
      }),
    ).rejects.toThrow('IDENTITY_MUTATION_PENDING_UNRESOLVED');
  });

  it('retains ambiguous 503 without claiming step-up retry owner', async () => {
    const claimSpy = vi.spyOn(stepUpScope, 'claimMasterStepUpRetryOwner');
    vi.spyOn(governanceAdmission, 'executeSecurityPrivilegedMutation').mockRejectedValueOnce(
      new Error('API error 503'),
    );
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());

    await expect(
      result.current.runWithStepUp({
        op: baseGovOp,
        assertStillAdmitted: () => true,
      }),
    ).rejects.toThrow('API error 503');

    expect(result.current.hasPending()).toBe(true);
    expect(claimSpy).not.toHaveBeenCalled();
  });

  it('does not retain pending after definitive USER_DELETION_BLOCKED', async () => {
    vi.spyOn(governanceAdmission, 'executeSecurityPrivilegedMutation').mockRejectedValueOnce(
      new Error('[USER_DELETION_BLOCKED] API error 400'),
    );
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    const deleteOp = {
      kind: 'user-delete' as const,
      action: 'PRIVACY_DATA_DELETION' as const,
      drawerGeneration: 1,
      userId: 'user-1',
      operationKey: 'del-1',
      payload: { reason: 'Governed deletion' },
    };

    await expect(
      result.current.runWithStepUp({
        op: deleteOp,
        allowAmbiguousRetry: false,
        assertStillAdmitted: () => true,
      }),
    ).rejects.toThrow('USER_DELETION_BLOCKED');
    expect(result.current.hasPending()).toBe(false);
  });

  it('ambiguous retry reuses original operation key', async () => {
    vi.spyOn(transport, 'authDispatchIdentityUnchanged').mockReturnValue(true);
    const execute = vi
      .spyOn(governanceAdmission, 'executeSecurityPrivilegedMutation')
      .mockRejectedValueOnce(new Error('API error 503'))
      .mockResolvedValueOnce({});
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());

    await expect(
      result.current.runWithStepUp({
        op: baseGovOp,
        assertStillAdmitted: () => true,
      }),
    ).rejects.toThrow('API error 503');

    await result.current.retryPendingAfterAmbiguousTransport();
    expect(execute).toHaveBeenLastCalledWith(
      expect.objectContaining({ operationKey: 'op-a', payload: expect.objectContaining({ idempotencyKey: 'op-a' }) }),
    );
  });

  it('does not ambiguous-retry via step-up continuation', async () => {
    vi.spyOn(governanceAdmission, 'executeSecurityPrivilegedMutation').mockRejectedValueOnce(
      new Error('API error 503'),
    );
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());

    await expect(
      result.current.runWithStepUp({
        op: baseGovOp,
        assertStillAdmitted: () => true,
      }),
    ).rejects.toThrow('API error 503');

    const stepUpRetried = await result.current.retryPendingAfterStepUp();
    expect(stepUpRetried).toBe(false);
    expect(result.current.hasPending()).toBe(true);
  });
});