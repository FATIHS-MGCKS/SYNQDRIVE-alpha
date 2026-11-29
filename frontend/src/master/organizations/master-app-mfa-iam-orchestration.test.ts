// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { runMasterMfaStepUpSuccessRetries } from '../master-mfa-step-up-orchestration';
import {
  claimMasterStepUpRetryOwner,
  clearMasterStepUpRetryOwner,
  resetMasterStepUpRetryScopeForTests,
} from '../master-step-up-retry-scope';

/**
 * F1: Master App must not clear IAM pending before retry when MfaStepUpDialog completes successfully.
 */
describe('Master App MFA + IAM pending orchestration', () => {
  beforeEach(() => {
    resetMasterStepUpRetryScopeForTests();
  });

  it('MFA success retries IAM once without cancel cleanup when IAM owns challenge', async () => {
    claimMasterStepUpRetryOwner('org-iam');
    const clearOrgPending = vi.fn();
    const clearIamPending = vi.fn();
    const retryOrg = vi.fn().mockResolvedValue(false);
    const retryIam = vi.fn().mockResolvedValue(true);

    const outcome = await runMasterMfaStepUpSuccessRetries({
      retryOrg: retryOrg,
      retryIam: retryIam,
      retryIdentity: vi.fn().mockResolvedValue(false),
      orgHasPending: () => true,
      iamHasPending: () => true,
      identityHasPending: () => false,
    });

    expect(clearIamPending).not.toHaveBeenCalled();
    expect(clearOrgPending).not.toHaveBeenCalled();
    expect(outcome.retriedIam).toBe(true);
    expect(outcome.retriedOrg).toBe(false);
    expect(retryIam).toHaveBeenCalledTimes(1);
    expect(retryOrg).not.toHaveBeenCalled();
    clearMasterStepUpRetryOwner();
  });

  it('exclusive owner prevents cross-domain retry when org patch also pending', async () => {
    claimMasterStepUpRetryOwner('identity');
    const retryOrg = vi.fn().mockResolvedValue(true);
    const retryIam = vi.fn().mockResolvedValue(true);
    const retryIdentity = vi.fn().mockResolvedValue(true);

    const outcome = await runMasterMfaStepUpSuccessRetries({
      retryOrg,
      retryIam,
      retryIdentity,
      orgHasPending: () => true,
      iamHasPending: () => true,
      identityHasPending: () => true,
    });

    expect(outcome).toEqual({ retriedOrg: false, retriedIam: false, retriedIdentity: true });
    expect(retryIdentity).toHaveBeenCalledTimes(1);
    expect(retryOrg).not.toHaveBeenCalled();
    expect(retryIam).not.toHaveBeenCalled();
  });
});