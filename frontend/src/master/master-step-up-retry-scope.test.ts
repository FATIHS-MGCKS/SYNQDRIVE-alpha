import { beforeEach, describe, expect, it } from 'vitest';
import {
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
});