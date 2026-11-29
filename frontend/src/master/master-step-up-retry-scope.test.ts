import { beforeEach, describe, expect, it } from 'vitest';
import {
  bindMasterStepUpRetryOwnerFromStepUpAction,
  claimMasterStepUpRetryOwner,
  clearMasterStepUpRetryOwner,
  getMasterStepUpRetryOwner,
  resetMasterStepUpRetryScopeForTests,
} from './master-step-up-retry-scope';

describe('masterStepUpRetryOwner claims', () => {
  beforeEach(() => {
    resetMasterStepUpRetryScopeForTests();
  });

  it('denies competing delayed owner overwrite', () => {
    expect(claimMasterStepUpRetryOwner('org-iam')).toBe(true);
    expect(claimMasterStepUpRetryOwner('identity')).toBe(false);
    expect(getMasterStepUpRetryOwner()).toBe('org-iam');
    clearMasterStepUpRetryOwner();
  });

  it('allows idempotent claim for same domain', () => {
    expect(claimMasterStepUpRetryOwner('org-patch')).toBe(true);
    expect(claimMasterStepUpRetryOwner('org-patch')).toBe(true);
    expect(getMasterStepUpRetryOwner()).toBe('org-patch');
  });

  it('C01: step-up-required bind cannot overwrite competing owner', () => {
    expect(claimMasterStepUpRetryOwner('org-iam')).toBe(true);
    expect(bindMasterStepUpRetryOwnerFromStepUpAction('MASTER_USER_MANAGEMENT')).toBe(false);
    expect(getMasterStepUpRetryOwner()).toBe('org-iam');
  });

  it('C01: concurrent step-up binds cannot steal an existing owner', async () => {
    expect(claimMasterStepUpRetryOwner('org-patch')).toBe(true);
    await Promise.all([
      Promise.resolve().then(() => bindMasterStepUpRetryOwnerFromStepUpAction('MASTER_USER_MANAGEMENT')),
      Promise.resolve().then(() => bindMasterStepUpRetryOwnerFromStepUpAction('MASTER_USER_MANAGEMENT')),
    ]);
    expect(getMasterStepUpRetryOwner()).toBe('org-patch');
  });

  it('C01: identity step-up bind claims through admission when owner is vacant', () => {
    expect(bindMasterStepUpRetryOwnerFromStepUpAction('MASTER_USER_MANAGEMENT')).toBe(true);
    expect(getMasterStepUpRetryOwner()).toBe('identity');
  });
});