// @vitest-environment happy-dom
import { describe, expect, it, beforeEach, vi } from 'vitest';
import * as transport from '../../lib/auth-api-transport';
import {
  assertGovernedDeletionDispatchAllowed,
  clearGovernedDeletionUnresolved,
  getUnresolvedGovernedDeletion,
  recordGovernedDeletionUncertainOutcome,
  resetGovernedDeletionUnresolvedStoreForTests,
} from './governed-deletion-unresolved-store';

describe('governed-deletion-unresolved-store (F30)', () => {
  const actorA = { principalId: 'admin-a', tokenFamily: 'fam-a', sessionEpoch: 1 };
  const actorB = { principalId: 'admin-b', tokenFamily: 'fam-b', sessionEpoch: 1 };

  beforeEach(() => {
    resetGovernedDeletionUnresolvedStoreForTests();
    vi.restoreAllMocks();
  });

  it('D14/F30: blocks dispatch for current actor only; no cross-actor metadata', () => {
    vi.spyOn(transport, 'captureAuthRequestDispatchIdentity').mockReturnValue({
      sessionEpoch: actorA.sessionEpoch,
      accessToken: 'secret-token-a',
      principalId: actorA.principalId,
      tokenFamily: actorA.tokenFamily,
    });
    recordGovernedDeletionUncertainOutcome({
      userId: 'user-a',
      operationKey: 'del-1',
      reason: 'Actor A governed reason',
      actorBinding: actorA,
    });
    const unresolved = getUnresolvedGovernedDeletion('user-a');
    expect(unresolved?.operationKey).toBe('del-1');
    expect(unresolved).not.toHaveProperty('accessToken');
    expect(unresolved?.reason).toBe('Actor A governed reason');
    expect(() => assertGovernedDeletionDispatchAllowed('user-a')).toThrow('USER_DELETION_OUTCOME_UNRESOLVED');

    vi.spyOn(transport, 'captureAuthRequestDispatchIdentity').mockReturnValue({
      sessionEpoch: actorB.sessionEpoch,
      accessToken: 'secret-token-b',
      principalId: actorB.principalId,
      tokenFamily: actorB.tokenFamily,
    });
    expect(getUnresolvedGovernedDeletion('user-a')).toBeNull();
    expect(() => assertGovernedDeletionDispatchAllowed('user-a')).not.toThrow();
    clearGovernedDeletionUnresolved('user-a');
  });
});