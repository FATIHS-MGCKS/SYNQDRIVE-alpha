import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  claimMasterStepUpRetryOwner,
  clearMasterStepUpRetryOwner,
  resetMasterStepUpRetryScopeForTests,
} from './master-step-up-retry-scope';
import { runMasterMfaStepUpSuccessRetries } from './master-mfa-step-up-orchestration';

describe('runMasterMfaStepUpSuccessRetries', () => {
  beforeEach(() => {
    resetMasterStepUpRetryScopeForTests();
  });

  it('MFA success retries only the bound owner when multiple domains are pending', async () => {
    claimMasterStepUpRetryOwner('org-iam');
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

    expect(outcome).toEqual({ retriedOrg: false, retriedIam: true, retriedIdentity: false });
    expect(retryOrg).not.toHaveBeenCalled();
    expect(retryIam).toHaveBeenCalledTimes(1);
    expect(retryIdentity).not.toHaveBeenCalled();
    clearMasterStepUpRetryOwner();
  });

  it('retries all domains with pending when owner is unset (single-domain legacy)', async () => {
    const retryOrg = vi.fn().mockResolvedValue(false);
    const retryIam = vi.fn().mockResolvedValue(true);
    const outcome = await runMasterMfaStepUpSuccessRetries({
      retryOrg,
      retryIam,
      retryIdentity: vi.fn().mockResolvedValue(false),
      orgHasPending: () => true,
      iamHasPending: () => true,
      identityHasPending: () => false,
    });
    expect(outcome.retriedIam).toBe(true);
    expect(outcome.retriedOrg).toBe(false);
    expect(retryOrg).toHaveBeenCalledTimes(1);
    expect(retryIam).toHaveBeenCalledTimes(1);
  });
});