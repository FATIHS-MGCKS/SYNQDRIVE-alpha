import {
  captureAuthRequestDispatchIdentity,
  type AuthRequestDispatchIdentity,
} from '../../lib/auth-api-transport';

/** Minimal actor binding — no access tokens persisted (SEAL-B1 F30). */
export type GovernedDeletionActorBinding = {
  principalId: string;
  tokenFamily: string;
  sessionEpoch: number;
};

export type UnresolvedGovernedDeletion = {
  userId: string;
  operationKey: string;
  reason: string;
  actorBinding: GovernedDeletionActorBinding;
  recordedAtMs: number;
};

const unresolvedByKey = new Map<string, UnresolvedGovernedDeletion>();

type GovernedDeletionStoreListener = () => void;
const governedDeletionListeners = new Set<GovernedDeletionStoreListener>();
let governedDeletionStoreRevision = 0;

function notifyGovernedDeletionStoreChanged(): void {
  governedDeletionStoreRevision += 1;
  governedDeletionListeners.forEach((listener) => listener());
}

export function subscribeGovernedDeletionUnresolved(
  listener: GovernedDeletionStoreListener,
): () => void {
  governedDeletionListeners.add(listener);
  return () => {
    governedDeletionListeners.delete(listener);
  };
}

export function getGovernedDeletionUnresolvedStoreRevision(): number {
  return governedDeletionStoreRevision;
}

export function actorBindingFromDispatchIdentity(auth: AuthRequestDispatchIdentity): GovernedDeletionActorBinding {
  return {
    principalId: auth.principalId,
    tokenFamily: auth.tokenFamily,
    sessionEpoch: auth.sessionEpoch,
  };
}

function storeKey(actor: GovernedDeletionActorBinding, userId: string): string {
  return `${actor.principalId}\0${actor.tokenFamily}\0${actor.sessionEpoch}\0${userId}`;
}

function currentActorBinding(): GovernedDeletionActorBinding | null {
  const live = captureAuthRequestDispatchIdentity();
  if (!live.principalId.trim() || !live.tokenFamily.trim()) return null;
  return actorBindingFromDispatchIdentity(live);
}

export function resetGovernedDeletionUnresolvedStoreForTests(): void {
  unresolvedByKey.clear();
  notifyGovernedDeletionStoreChanged();
}

/** Returns unresolved state for the current authenticated principal only. */
export function getUnresolvedGovernedDeletion(userId: string): UnresolvedGovernedDeletion | null {
  const actor = currentActorBinding();
  if (!actor) return null;
  return unresolvedByKey.get(storeKey(actor, userId)) ?? null;
}

export function hasUnresolvedGovernedDeletion(userId: string): boolean {
  return getUnresolvedGovernedDeletion(userId) != null;
}

/** After ambiguous transport following an attempted delete dispatch — replay unsafe. */
export function recordGovernedDeletionUncertainOutcome(input: {
  userId: string;
  operationKey: string;
  reason: string;
  actorBinding: GovernedDeletionActorBinding;
}): void {
  unresolvedByKey.set(storeKey(input.actorBinding, input.userId), {
    userId: input.userId,
    operationKey: input.operationKey,
    reason: input.reason,
    actorBinding: input.actorBinding,
    recordedAtMs: Date.now(),
  });
  notifyGovernedDeletionStoreChanged();
}

export function assertGovernedDeletionDispatchAllowed(userId: string): void {
  if (hasUnresolvedGovernedDeletion(userId)) {
    throw new Error('USER_DELETION_OUTCOME_UNRESOLVED');
  }
}

/** Only when authoritative reconciliation establishes it is safe to attempt a new independent operation. */
export function clearGovernedDeletionUnresolved(userId: string): void {
  const actor = currentActorBinding();
  if (!actor) return;
  unresolvedByKey.delete(storeKey(actor, userId));
  notifyGovernedDeletionStoreChanged();
}

/**
 * In-memory unresolved deletion state is scoped to the browser session and authenticated principal.
 * Full page reload or auth logout drops unresolved records without backend persistence.
 */
export const GOVERNED_DELETION_UNRESOLVED_IN_MEMORY_ONLY = true;