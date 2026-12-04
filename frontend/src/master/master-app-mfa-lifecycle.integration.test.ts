// @vitest-environment happy-dom
import { act } from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook } from '../test/renderHook';
import * as stepUpScope from './master-step-up-retry-scope';
import * as governanceAdmission from './security-access/master-security-governance-admission';
import * as transport from '../lib/auth-api-transport';
import { useMasterIdentityPrivilegedMutations } from './security-access/useMasterIdentityPrivilegedMutations';
import {
  getUnresolvedGovernedDeletion,
  resetGovernedDeletionUnresolvedStoreForTests,
} from './security-access/governed-deletion-unresolved-store';

const deleteUser = vi.hoisted(() => vi.fn());

vi.mock('../lib/api', async (importOriginal) => {
  const mod = await importOriginal<typeof import('../lib/api')>();
  return {
    ...mod,
    api: {
      ...mod.api,
      users: {
        ...mod.api.users,
        delete: (...args: unknown[]) => deleteUser(...args),
      },
    },
  };
});
import { useMasterOrganizationIamMutations } from './organizations/useMasterOrganizationIamMutations';
import {
  applyMasterStepUpOriginInvalidated,
  handleMasterMfaDialogCancel,
  handleMasterMfaDialogSuccess,
} from './master-app-mfa-lifecycle';

describe('Harness C — production App MFA lifecycle handlers', () => {
  const baseOp = {
    kind: 'mfa-reset' as const,
    action: 'MFA_RESET_OTHER_USER' as const,
    drawerGeneration: 1,
    userId: 'user-c',
    operationKey: 'op-c',
    payload: { reason: 'Harness C', idempotencyKey: 'op-c' },
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    deleteUser.mockReset();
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

  it('C-origin: ambiguous identity pending survives production origin invalidation handler', async () => {
    vi.spyOn(governanceAdmission, 'executeSecurityPrivilegedMutation').mockRejectedValueOnce(
      new Error('API error 503'),
    );
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: baseOp, assertStillAdmitted: () => true }),
    ).rejects.toThrow('API error 503');
    applyMasterStepUpOriginInvalidated();
    expect(result.current.getPendingRetentionKind()).toBe('AMBIGUOUS_TRANSPORT');
  });

  it('C-cancel: identity cancel clears only STEP_UP, not ambiguous deletion outcome', async () => {
    const execute = vi
      .spyOn(governanceAdmission, 'executeSecurityPrivilegedMutation')
      .mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'));
    const { result: identity } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      identity.current.runWithStepUp({ op: baseOp, assertStillAdmitted: () => true }),
    ).rejects.toThrow('STEP_UP_REQUIRED');
    stepUpScope.claimMasterStepUpRetryOwner('identity');
    const { result: iam } = renderHook(() => useMasterOrganizationIamMutations());
    handleMasterMfaDialogCancel({
      clearOrgPatchPending: vi.fn(),
      iamMutations: iam.current,
      identityMutations: identity.current,
    });
    expect(identity.current.hasPending()).toBe(false);
    expect(execute).toHaveBeenCalledTimes(1);

    vi.spyOn(governanceAdmission, 'executeSecurityPrivilegedMutation').mockRejectedValueOnce(
      new Error('API error 503'),
    );
    const deleteOp = {
      kind: 'user-delete' as const,
      action: 'PRIVACY_DATA_DELETION' as const,
      drawerGeneration: 1,
      userId: 'del-c',
      operationKey: 'del-c',
      payload: { reason: 'x' },
    };
    await expect(
      identity.current.runWithStepUp({
        op: deleteOp,
        assertStillAdmitted: () => true,
        allowAmbiguousRetry: false,
      }),
    ).rejects.toThrow('API error 503');
    stepUpScope.claimMasterStepUpRetryOwner('identity');
    handleMasterMfaDialogCancel({
      clearOrgPatchPending: vi.fn(),
      iamMutations: iam.current,
      identityMutations: identity.current,
    });
    expect(identity.current.hasPending()).toBe(false);
    expect(getUnresolvedGovernedDeletion('del-c')).toBeTruthy();
  });

  it('C-cancel: ambiguous→STEP_UP identity lineage survives production MFA cancel', async () => {
    const execute = vi
      .spyOn(governanceAdmission, 'executeSecurityPrivilegedMutation')
      .mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'))
      .mockRejectedValueOnce(new Error('API error 503'))
      .mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'));
    const { result: identity } = renderHook(() => useMasterIdentityPrivilegedMutations());
    const { result: iam } = renderHook(() => useMasterOrganizationIamMutations());
    await expect(
      identity.current.runWithStepUp({ op: baseOp, assertStillAdmitted: () => true }),
    ).rejects.toThrow('STEP_UP_REQUIRED');
    await act(async () => {
      await expect(identity.current.retryPendingAfterStepUp()).rejects.toThrow('API error 503');
    });
    await act(async () => {
      await expect(identity.current.retryPendingAfterAmbiguousTransport()).rejects.toThrow(
        'STEP_UP_REQUIRED',
      );
    });
    expect(identity.current.getPendingRetentionKind()).toBe('STEP_UP');
    const opKey = identity.current.getPendingOp()?.operationKey;
    stepUpScope.claimMasterStepUpRetryOwner('identity');
    const iamClear = vi.spyOn(iam.current, 'clearPending');
    handleMasterMfaDialogCancel({
      clearOrgPatchPending: vi.fn(),
      iamMutations: iam.current,
      identityMutations: identity.current,
    });
    expect(identity.current.hasPending()).toBe(true);
    expect(identity.current.getPendingOp()?.operationKey).toBe(opKey);
    expect(execute).toHaveBeenCalledTimes(3);
    expect(iamClear).not.toHaveBeenCalled();
    stepUpScope.claimMasterStepUpRetryOwner('org-iam');
    handleMasterMfaDialogCancel({
      clearOrgPatchPending: vi.fn(),
      iamMutations: iam.current,
      identityMutations: identity.current,
    });
    expect(identity.current.hasPending()).toBe(true);
    expect(identity.current.getPendingOp()?.operationKey).toBe(opKey);
  });

  it('C-success: unrelated MFA success does not retry ambiguous identity pending', async () => {
    vi.spyOn(governanceAdmission, 'executeSecurityPrivilegedMutation').mockRejectedValueOnce(
      new Error('API error 503'),
    );
    const { result: identity } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      identity.current.runWithStepUp({ op: baseOp, assertStillAdmitted: () => true }),
    ).rejects.toThrow('API error 503');
    stepUpScope.claimMasterStepUpRetryOwner('org-iam');
    const { result: iam } = renderHook(() => useMasterOrganizationIamMutations());
    const wrap = async (runner: () => Promise<boolean>) => runner();
    const outcome = await handleMasterMfaDialogSuccess(
      {
        retryOrgPatch: async () => false,
        iamMutations: iam.current,
        identityMutations: identity.current,
        orgHasPending: () => false,
      },
      wrap,
    );
    expect(outcome.retriedIdentity).toBe(false);
    expect(identity.current.getPendingRetentionKind()).toBe('AMBIGUOUS_TRANSPORT');
  });

  it('D08: production MFA success orchestration does not replay ambiguous deletion', async () => {
    deleteUser.mockRejectedValueOnce(new Error('API error 503'));
    const deleteOp = {
      kind: 'user-delete' as const,
      action: 'PRIVACY_DATA_DELETION' as const,
      drawerGeneration: 1,
      userId: 'user-d8',
      operationKey: 'del-d8',
      payload: { reason: 'D08 harness' },
    };
    const { result: identity } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      identity.current.runWithStepUp({
        op: deleteOp,
        assertStillAdmitted: () => true,
        allowAmbiguousRetry: false,
      }),
    ).rejects.toThrow('API error 503');
    stepUpScope.claimMasterStepUpRetryOwner('org-iam');
    const { result: iam } = renderHook(() => useMasterOrganizationIamMutations());
    const outcome = await handleMasterMfaDialogSuccess(
      {
        retryOrgPatch: async () => false,
        iamMutations: iam.current,
        identityMutations: identity.current,
        orgHasPending: () => false,
      },
      async (r) => r(),
    );
    expect(outcome.retriedIdentity).toBe(false);
    expect(deleteUser).toHaveBeenCalledTimes(1);
    expect(getUnresolvedGovernedDeletion('user-d8')).toBeTruthy();
  });

  it('C-success: bound owner resumes only its STEP_UP continuation', async () => {
    const execute = vi
      .spyOn(governanceAdmission, 'executeSecurityPrivilegedMutation')
      .mockRejectedValueOnce(new Error('[STEP_UP_REQUIRED] MFA'))
      .mockResolvedValueOnce({ ok: true });
    const { result: identity } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      identity.current.runWithStepUp({ op: baseOp, assertStillAdmitted: () => true }),
    ).rejects.toThrow('STEP_UP_REQUIRED');
    stepUpScope.claimMasterStepUpRetryOwner('identity');
    const { result: iam } = renderHook(() => useMasterOrganizationIamMutations());
    const outcome = await handleMasterMfaDialogSuccess(
      {
        retryOrgPatch: async () => false,
        iamMutations: iam.current,
        identityMutations: identity.current,
        orgHasPending: () => false,
      },
      async (r) => r(),
    );
    expect(outcome.retriedIdentity).toBe(true);
    expect(execute).toHaveBeenCalledTimes(2);
    expect(identity.current.hasPending()).toBe(false);
  });
});