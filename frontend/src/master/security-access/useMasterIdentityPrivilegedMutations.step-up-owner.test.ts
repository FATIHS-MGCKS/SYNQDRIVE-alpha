// @vitest-environment happy-dom
import { act } from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook } from '../../test/renderHook';
import * as governanceAdmission from './master-security-governance-admission';
import * as stepUpScope from '../master-step-up-retry-scope';
import { useMasterIdentityPrivilegedMutations } from './useMasterIdentityPrivilegedMutations';

describe('F28 step-up owner isolation', () => {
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
    stepUpScope.resetMasterStepUpRetryScopeForTests();
  });

  it('T11/F28: refused identity owner claim does not retain competing step-up pending', async () => {
    stepUpScope.claimMasterStepUpRetryOwner('org-iam');
    vi.spyOn(governanceAdmission, 'executeSecurityPrivilegedMutation').mockRejectedValueOnce(
      new Error('[STEP_UP_REQUIRED] MFA'),
    );
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: baseGovOp, assertStillAdmitted: () => true }),
    ).rejects.toThrow('IDENTITY_STEP_UP_OWNER_CONFLICT');
    expect(result.current.hasPending()).toBe(false);
    expect(stepUpScope.getMasterStepUpRetryOwner()).toBe('org-iam');
  });

  it('F28: identity success releases only identity owner', async () => {
    vi.spyOn(governanceAdmission, 'executeSecurityPrivilegedMutation').mockResolvedValueOnce({});
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    stepUpScope.claimMasterStepUpRetryOwner('org-iam');
    await act(async () => {
      await result.current.runWithStepUp({ op: baseGovOp, assertStillAdmitted: () => true });
    });
    expect(stepUpScope.getMasterStepUpRetryOwner()).toBe('org-iam');
  });
});