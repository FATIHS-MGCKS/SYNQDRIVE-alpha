import { captureAuthRequestDispatchIdentity, type AuthRequestDispatchIdentity } from '../../lib/auth-api-transport';

export type UnresolvedGovernedDeletion = {
  userId: string;
  operationKey: string;
  reason: string;
  authIdentity: AuthRequestDispatchIdentity;
  recordedAtMs: number;
};

const unresolvedByUserId = new Map<string, UnresolvedGovernedDeletion>();

export function resetGovernedDeletionUnresolvedStoreForTests(): void {
  unresolvedByUserId.clear();
}

export function getUnresolvedGovernedDeletion(userId: string): UnresolvedGovernedDeletion | null {
  return unresolvedByUserId.get(userId) ?? null;
}

export function hasUnresolvedGovernedDeletion(userId: string): boolean {
  return unresolvedByUserId.has(userId);
}

/** After ambiguous transport following an attempted delete dispatch — replay unsafe. */
export function recordGovernedDeletionUncertainOutcome(input: {
  userId: string;
  operationKey: string;
  reason: string;
}): void {
  unresolvedByUserId.set(input.userId, {
    userId: input.userId,
    operationKey: input.operationKey,
    reason: input.reason,
    authIdentity: captureAuthRequestDispatchIdentity(),
    recordedAtMs: Date.now(),
  });
}

export function assertGovernedDeletionDispatchAllowed(userId: string): void {
  if (hasUnresolvedGovernedDeletion(userId)) {
    throw new Error('USER_DELETION_OUTCOME_UNRESOLVED');
  }
}

/** Only when authoritative reconciliation establishes it is safe to attempt a new independent operation. */
export function clearGovernedDeletionUnresolved(userId: string): void {
  unresolvedByUserId.delete(userId);
}