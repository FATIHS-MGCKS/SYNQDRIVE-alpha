import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  claimMasterStepUpRetryOwner,
  clearMasterStepUpRetryOwner,
  resetMasterStepUpRetryScopeForTests,
} from './master-step-up-retry-scope';
import {
  resetMasterMfaStepUpSuccessRetryInFlightForTests,
  runMasterMfaStepUpSuccessRetries,
} from './master-mfa-step-up-orchestration';

describe('runMasterMfaStepUpSuccessRetries', () => {
  beforeEach(() => {
    resetMasterStepUpRetryScopeForTests();
    resetMasterMfaStepUpSuccessRetryInFlightForTests();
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

  it('denies multi-domain retry when owner is unset', async () => {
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
    expect(outcome).toEqual({ retriedOrg: false, retriedIam: false, retriedIdentity: false });
    expect(retryOrg).not.toHaveBeenCalled();
    expect(retryIam).not.toHaveBeenCalled();
  });

  it('allows exactly one retry when owner unset but only one domain pending', async () => {
    const retryIam = vi.fn().mockResolvedValue(true);
    const outcome = await runMasterMfaStepUpSuccessRetries({
      retryOrg: vi.fn().mockResolvedValue(false),
      retryIam,
      retryIdentity: vi.fn().mockResolvedValue(false),
      orgHasPending: () => false,
      iamHasPending: () => true,
      identityHasPending: () => false,
    });
    expect(outcome).toEqual({ retriedOrg: false, retriedIam: true, retriedIdentity: false });
    expect(retryIam).toHaveBeenCalledTimes(1);
  });

  it('C01: concurrent MFA success dispatch invokes at most one identity retry', async () => {
    claimMasterStepUpRetryOwner('identity');
    const retryIdentity = vi.fn().mockResolvedValue(true);
    const input = {
      retryOrg: vi.fn().mockResolvedValue(false),
      retryIam: vi.fn().mockResolvedValue(false),
      retryIdentity,
      orgHasPending: () => false,
      iamHasPending: () => false,
      identityHasPending: () => true,
    };
    await Promise.all([
      runMasterMfaStepUpSuccessRetries(input),
      runMasterMfaStepUpSuccessRetries(input),
    ]);
    expect(retryIdentity).toHaveBeenCalledTimes(1);
    clearMasterStepUpRetryOwner();
  });

  it('duplicate MFA success dispatch does not retry after pending clears', async () => {
    claimMasterStepUpRetryOwner('identity');
  let identityPending = true;
    const retryIdentity = vi.fn().mockImplementation(async () => {
      identityPending = false;
      return true;
    });
    const input = {
      retryOrg: vi.fn().mockResolvedValue(false),
      retryIam: vi.fn().mockResolvedValue(false),
      retryIdentity,
      orgHasPending: () => false,
      iamHasPending: () => false,
      identityHasPending: () => identityPending,
    };
    await runMasterMfaStepUpSuccessRetries(input);
    await runMasterMfaStepUpSuccessRetries(input);
    expect(retryIdentity).toHaveBeenCalledTimes(1);
    clearMasterStepUpRetryOwner();
  });

});