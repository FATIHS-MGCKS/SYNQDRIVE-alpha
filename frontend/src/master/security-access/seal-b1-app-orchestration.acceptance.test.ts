// @vitest-environment happy-dom
import { act } from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook } from '../../test/renderHook';
import * as governanceAdmission from './master-security-governance-admission';
import * as stepUpScope from '../master-step-up-retry-scope';
import * as transport from '../../lib/auth-api-transport';
import { onMfaStepUpDialogCancelled } from '../../lib/mfa-step-up-admission';
import { useMasterIdentityPrivilegedMutations } from './useMasterIdentityPrivilegedMutations';

/** Mirrors App `synqdrive:step-up-origin-invalidated` handler (no cross-domain pending clear). */
function simulateMasterOriginInvalidated() {
  onMfaStepUpDialogCancelled();
}

describe('R02 App origin invalidation contract', () => {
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

  it('ambiguous identity pending survives origin invalidation (MFA admission cancel only)', async () => {
    vi.spyOn(governanceAdmission, 'executeSecurityPrivilegedMutation').mockRejectedValueOnce(
      new Error('API error 503'),
    );
    const { result } = renderHook(() => useMasterIdentityPrivilegedMutations());
    await expect(
      result.current.runWithStepUp({ op: baseGovOp, assertStillAdmitted: () => true }),
    ).rejects.toThrow('API error 503');
    expect(result.current.getPendingRetentionKind()).toBe('AMBIGUOUS_TRANSPORT');
    simulateMasterOriginInvalidated();
    expect(result.current.getPendingRetentionKind()).toBe('AMBIGUOUS_TRANSPORT');
    expect(result.current.getPendingOp()?.operationKey).toBe('op-a');
  });

  it('identity STEP_UP pending survives when org-iam owns retry channel', async () => {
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
    simulateMasterOriginInvalidated();
    expect(stepUpScope.getMasterStepUpRetryOwner()).toBe('org-iam');
  });
});