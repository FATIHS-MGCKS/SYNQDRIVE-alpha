// @vitest-environment happy-dom
import { describe, expect, it, beforeEach } from 'vitest';
import {
  assertGovernedDeletionDispatchAllowed,
  clearGovernedDeletionUnresolved,
  getUnresolvedGovernedDeletion,
  recordGovernedDeletionUncertainOutcome,
  resetGovernedDeletionUnresolvedStoreForTests,
} from './governed-deletion-unresolved-store';

describe('governed-deletion-unresolved-store (D14)', () => {
  beforeEach(() => resetGovernedDeletionUnresolvedStoreForTests());

  it('blocks dispatch while outcome unresolved and clears only on explicit clear', () => {
    recordGovernedDeletionUncertainOutcome({
      userId: 'user-a',
      operationKey: 'del-1',
      reason: 'Governed reason text',
    });
    expect(getUnresolvedGovernedDeletion('user-a')?.operationKey).toBe('del-1');
    expect(() => assertGovernedDeletionDispatchAllowed('user-a')).toThrow('USER_DELETION_OUTCOME_UNRESOLVED');
    clearGovernedDeletionUnresolved('user-a');
    expect(() => assertGovernedDeletionDispatchAllowed('user-a')).not.toThrow();
  });
});