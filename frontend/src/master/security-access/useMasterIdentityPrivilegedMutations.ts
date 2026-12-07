import { useCallback, useMemo, useRef, useState } from 'react';
import {
  authDispatchIdentityAllowsAmbiguousRetry,
  authDispatchIdentityAllowsStepUpRetry,
  authDispatchIdentityUnchanged,
  captureAuthRequestDispatchIdentity,
  type AuthRequestDispatchIdentity,
} from '../../lib/auth-api-transport';
import {
  classifyPrivilegedMutationFailure,
  isAmbiguousPrivilegedTransportFailure,
  shouldClearPrivilegedMutation,
  type PrivilegedMutationFailureKind,
} from './master-security-privileged-retry';
import {
  claimMasterStepUpRetryOwner,
  clearMasterStepUpRetryOwner,
  getMasterStepUpRetryOwner,
} from '../master-step-up-retry-scope';
import {
  cloneSecurityPrivilegedOp,
  executeSecurityPrivilegedMutation,
  type MasterSecurityPrivilegedPendingOp,
} from './master-security-governance-admission';
import {
  actorBindingFromDispatchIdentity,
  assertGovernedDeletionDispatchAllowed,
  recordGovernedDeletionUncertainOutcome,
} from './governed-deletion-unresolved-store';

export type MasterIdentityPrivilegedRunRequest = {
  op: MasterSecurityPrivilegedPendingOp;
  assertStillAdmitted: () => boolean;
  /** When set, step-up retry may complete without re-dispatch if privileged admission is stale but mutation target still matches. */
  assertMutationTargetCurrent?: () => boolean;
  onSuccess?: (result: unknown) => void | Promise<void>;
  isStepUpRetry?: boolean;
  /** When false, ambiguous transport failures do not retain pending (e.g. deletion). */
  allowAmbiguousRetry?: boolean;
  isAmbiguousRetry?: boolean;
};

type StoredPending = {
  op: MasterSecurityPrivilegedPendingOp;
  authIdentity: AuthRequestDispatchIdentity;
  assertStillAdmitted: () => boolean;
  assertMutationTargetCurrent?: () => boolean;
  onSuccess?: (result: unknown) => void | Promise<void>;
  allowAmbiguousRetry: boolean;
  retentionKind?: PrivilegedMutationFailureKind;
  /** True once executeSecurityPrivilegedMutation was invoked for this operation lineage. */
  apiDispatchAttempted?: boolean;
  /** Ambiguous transport outcome must survive stale admission / STEP_UP retention changes. */
  ambiguousOutcomeProtected?: boolean;
};

type DispatchMode = 'initial' | 'step-up-retry' | 'ambiguous-retry';

function assertPreDispatch(pending: StoredPending, mode: DispatchMode): void {
  if (!pending.assertStillAdmitted()) {
    throw new Error('IDENTITY_ADMISSION_STALE');
  }
  const authOk =
    mode === 'step-up-retry'
      ? authDispatchIdentityAllowsStepUpRetry(pending.authIdentity)
      : mode === 'ambiguous-retry'
        ? authDispatchIdentityAllowsAmbiguousRetry(pending.authIdentity)
        : authDispatchIdentityUnchanged(pending.authIdentity);
  if (!authOk) {
    throw new Error('IDENTITY_AUTH_DISPATCH_CHANGED');
  }
}

function authAllowsPendingRetain(
  envelope: StoredPending,
  dispatchMode: DispatchMode,
  failureKind: PrivilegedMutationFailureKind,
): boolean {
  if (failureKind === 'STEP_UP') {
    if (dispatchMode === 'step-up-retry' || dispatchMode === 'ambiguous-retry') {
      return authDispatchIdentityAllowsAmbiguousRetry(envelope.authIdentity);
    }
    return authDispatchIdentityUnchanged(envelope.authIdentity);
  }
  if (failureKind === 'AMBIGUOUS_TRANSPORT') {
    if (dispatchMode === 'step-up-retry') {
      return authDispatchIdentityAllowsStepUpRetry(envelope.authIdentity);
    }
    if (dispatchMode === 'ambiguous-retry') {
      return authDispatchIdentityAllowsAmbiguousRetry(envelope.authIdentity);
    }
    return authDispatchIdentityUnchanged(envelope.authIdentity);
  }
  return authDispatchIdentityUnchanged(envelope.authIdentity);
}

function releaseIdentityStepUpOwner(): void {
  if (getMasterStepUpRetryOwner() === 'identity') {
    clearMasterStepUpRetryOwner();
  }
}

/** Undispatched STEP_UP may be cancelled; ambiguous dispatch lineage may not be cleared. */
function identityPendingCancellationAllowed(pending: StoredPending): boolean {
  return !pending.ambiguousOutcomeProtected;
}

function recordDeletionUncertainFromEnvelope(
  op: MasterSecurityPrivilegedPendingOp,
  authIdentity: AuthRequestDispatchIdentity,
): void {
  if (op.kind !== 'user-delete') return;
  recordGovernedDeletionUncertainOutcome({
    userId: op.userId,
    operationKey: op.operationKey,
    reason: op.payload.reason ?? '',
    actorBinding: actorBindingFromDispatchIdentity(authIdentity),
  });
}

export function useMasterIdentityPrivilegedMutations() {
  const pendingRef = useRef<StoredPending | null>(null);
  const inFlightRef = useRef(false);
  const [pendingRevision, setPendingRevision] = useState(0);
  const touchPending = useCallback(() => {
    setPendingRevision((n) => n + 1);
  }, []);

  const clearPending = useCallback(() => {
    const pending = pendingRef.current;
    if (!pending || !identityPendingCancellationAllowed(pending)) {
      return;
    }
    pendingRef.current = null;
    releaseIdentityStepUpOwner();
    touchPending();
  }, [touchPending]);

  const clearPendingIf = useCallback(
    (predicate: (op: MasterSecurityPrivilegedPendingOp) => boolean) => {
      const pending = pendingRef.current;
      if (
        pending &&
        pending.retentionKind === 'STEP_UP' &&
        identityPendingCancellationAllowed(pending) &&
        predicate(pending.op)
      ) {
        pendingRef.current = null;
        releaseIdentityStepUpOwner();
        touchPending();
      }
    },
    [touchPending],
  );

  const hasAmbiguousOutcomeProtected = useCallback(
    () => Boolean(pendingRef.current?.ambiguousOutcomeProtected),
    [],
  );

  const isPendingFor = useCallback((predicate: (op: MasterSecurityPrivilegedPendingOp) => boolean) => {
    const pending = pendingRef.current;
    return Boolean(pending && predicate(pending.op));
  }, []);

  const retainPending = useCallback(
    (base: StoredPending, failureKind: PrivilegedMutationFailureKind) => {
      const previousKind = pendingRef.current?.retentionKind;
      if (failureKind === 'STEP_UP') {
        const claimed = claimMasterStepUpRetryOwner('identity');
        if (!claimed) {
          throw new Error('IDENTITY_STEP_UP_OWNER_CONFLICT');
        }
      }
      pendingRef.current = {
        ...base,
        op: cloneSecurityPrivilegedOp(base.op),
        retentionKind: failureKind,
        ambiguousOutcomeProtected:
          failureKind === 'AMBIGUOUS_TRANSPORT' || Boolean(base.ambiguousOutcomeProtected),
      };
      touchPending();
      if (failureKind === 'AMBIGUOUS_TRANSPORT' && previousKind === 'STEP_UP') {
        releaseIdentityStepUpOwner();
      }
    },
    [touchPending],
  );

  const dispatchStoredEnvelope = useCallback(
    async (envelope: StoredPending, dispatchMode: DispatchMode) => {
      if (inFlightRef.current) {
        throw new Error('IDENTITY_MUTATION_IN_FLIGHT');
      }
      inFlightRef.current = true;
      let apiDispatchAttempted = false;
      const lineageEnvelope: StoredPending = {
        ...envelope,
        apiDispatchAttempted: envelope.apiDispatchAttempted,
        ambiguousOutcomeProtected: envelope.ambiguousOutcomeProtected,
      };
      try {
        assertPreDispatch(lineageEnvelope, dispatchMode);
        apiDispatchAttempted = true;
        const result = await executeSecurityPrivilegedMutation(lineageEnvelope.op);
        assertPreDispatch(lineageEnvelope, dispatchMode);
        pendingRef.current = null;
        releaseIdentityStepUpOwner();
        touchPending();
        if (lineageEnvelope.onSuccess) {
          try {
            await lineageEnvelope.onSuccess(result);
          } catch {
            /* Refresh failure after authoritative mutation success — do not retain or replay mutation. */
          }
        }
        return result;
      } catch (err) {
        if (
          lineageEnvelope.op.kind === 'user-delete' &&
          isAmbiguousPrivilegedTransportFailure(err)
        ) {
          recordDeletionUncertainFromEnvelope(lineageEnvelope.op, lineageEnvelope.authIdentity);
          pendingRef.current = null;
          releaseIdentityStepUpOwner();
          touchPending();
          throw err;
        }

        const failureKind = classifyPrivilegedMutationFailure(err, {
          allowAmbiguousRetry: lineageEnvelope.allowAmbiguousRetry,
        });
        const retaining = failureKind === 'STEP_UP' || failureKind === 'AMBIGUOUS_TRANSPORT';
        const dispatchAlreadyAttempted =
          apiDispatchAttempted || Boolean(lineageEnvelope.apiDispatchAttempted);

        if (retaining) {
          const admissionOk = lineageEnvelope.assertStillAdmitted();
          const authOk = authAllowsPendingRetain(lineageEnvelope, dispatchMode, failureKind);
          const retainDespiteStaleOrigin =
            dispatchAlreadyAttempted &&
            (failureKind === 'AMBIGUOUS_TRANSPORT' || failureKind === 'STEP_UP');
          const baseForRetain: StoredPending = {
            ...lineageEnvelope,
            apiDispatchAttempted: dispatchAlreadyAttempted,
          };
          if ((!admissionOk && !retainDespiteStaleOrigin) || !authOk) {
            pendingRef.current = null;
            releaseIdentityStepUpOwner();
            touchPending();
          } else {
            try {
              retainPending(baseForRetain, failureKind);
            } catch (ownerErr) {
              pendingRef.current = null;
              releaseIdentityStepUpOwner();
              touchPending();
              throw ownerErr;
            }
          }
        } else if (
          shouldClearPrivilegedMutation(err) ||
          failureKind === 'DEFINITIVE' ||
          failureKind === 'CLEAR_ENROLLMENT'
        ) {
          pendingRef.current = null;
          releaseIdentityStepUpOwner();
          touchPending();
        }
        throw err;
      } finally {
        inFlightRef.current = false;
      }
    },
    [retainPending, touchPending],
  );

  const runWithStepUp = useCallback(
    async (request: MasterIdentityPrivilegedRunRequest) => {
      if (inFlightRef.current) {
        throw new Error('IDENTITY_MUTATION_IN_FLIGHT');
      }
      if (request.isStepUpRetry || request.isAmbiguousRetry) {
        throw new Error('IDENTITY_RETRY_USE_PENDING_METHOD');
      }
      if (pendingRef.current) {
        throw new Error('IDENTITY_MUTATION_PENDING_UNRESOLVED');
      }
      const allowAmbiguous = request.allowAmbiguousRetry ?? request.op.kind !== 'user-delete';
      if (request.op.kind === 'user-delete') {
        assertGovernedDeletionDispatchAllowed(request.op.userId);
      }

      const envelope: StoredPending = {
        op: cloneSecurityPrivilegedOp(request.op),
        authIdentity: captureAuthRequestDispatchIdentity(),
        assertStillAdmitted: request.assertStillAdmitted,
        assertMutationTargetCurrent: request.assertMutationTargetCurrent,
        onSuccess: request.onSuccess,
        allowAmbiguousRetry: allowAmbiguous,
      };

      await dispatchStoredEnvelope(envelope, 'initial');
    },
    [dispatchStoredEnvelope],
  );

  const hasPending = useCallback(() => Boolean(pendingRef.current), []);

  const retryPendingForRetention = useCallback(
    async (expected: 'STEP_UP' | 'AMBIGUOUS_TRANSPORT') => {
      const pending = pendingRef.current;
      if (!pending || pending.retentionKind !== expected) return false;
      if (pending.op.kind === 'user-delete' && expected === 'AMBIGUOUS_TRANSPORT') {
        return false;
      }
      const preMode: DispatchMode = expected === 'STEP_UP' ? 'step-up-retry' : 'ambiguous-retry';
      try {
        assertPreDispatch(pending, preMode);
      } catch (err) {
        if (err instanceof Error && err.message === 'IDENTITY_ADMISSION_STALE') {
          if (
            expected === 'STEP_UP' &&
            pending.apiDispatchAttempted &&
            pending.assertMutationTargetCurrent?.()
          ) {
            const onSuccess = pending.onSuccess;
            pendingRef.current = null;
            releaseIdentityStepUpOwner();
            touchPending();
            if (onSuccess) {
              try {
                await onSuccess(undefined);
              } catch {
                /* Refresh failure after authoritative mutation success — do not retain or replay mutation. */
              }
            }
            return true;
          }
          const protectedAmbiguous =
            pending.retentionKind === 'AMBIGUOUS_TRANSPORT' || pending.ambiguousOutcomeProtected;
          if (!protectedAmbiguous && pending.retentionKind === 'STEP_UP') {
            pendingRef.current = null;
            releaseIdentityStepUpOwner();
            touchPending();
          }
          throw err;
        }
        pendingRef.current = null;
        releaseIdentityStepUpOwner();
        touchPending();
        if (err instanceof Error && err.message === 'IDENTITY_AUTH_DISPATCH_CHANGED') {
          throw err;
        }
        throw new Error('IDENTITY_ADMISSION_STALE');
      }
      const envelope: StoredPending = {
        op: cloneSecurityPrivilegedOp(pending.op),
        authIdentity: pending.authIdentity,
        assertStillAdmitted: pending.assertStillAdmitted,
        assertMutationTargetCurrent: pending.assertMutationTargetCurrent,
        onSuccess: pending.onSuccess,
        allowAmbiguousRetry: pending.allowAmbiguousRetry,
        apiDispatchAttempted: pending.apiDispatchAttempted,
        ambiguousOutcomeProtected: pending.ambiguousOutcomeProtected,
      };
      const dispatchMode: DispatchMode = expected === 'STEP_UP' ? 'step-up-retry' : 'ambiguous-retry';
      await dispatchStoredEnvelope(envelope, dispatchMode);
      return true;
    },
    [dispatchStoredEnvelope, touchPending],
  );

  const retryPendingAfterStepUp = useCallback(
    () => retryPendingForRetention('STEP_UP'),
    [retryPendingForRetention],
  );

  const retryPendingAfterAmbiguousTransport = useCallback(
    () => retryPendingForRetention('AMBIGUOUS_TRANSPORT'),
    [retryPendingForRetention],
  );

  const getPendingRetentionKind = useCallback((): PrivilegedMutationFailureKind | null => {
    return pendingRef.current?.retentionKind ?? null;
  }, []);

  const getPendingOp = useCallback((): MasterSecurityPrivilegedPendingOp | null => {
    return pendingRef.current ? cloneSecurityPrivilegedOp(pendingRef.current.op) : null;
  }, []);

  return useMemo(
    () => ({
      runWithStepUp,
      retryPendingAfterStepUp,
      retryPendingAfterAmbiguousTransport,
      clearPending,
      clearPendingIf,
      hasAmbiguousOutcomeProtected,
      hasPending,
      isPendingFor,
      getPendingRetentionKind,
      getPendingOp,
      pendingRevision,
    }),
    [
      runWithStepUp,
      retryPendingAfterStepUp,
      retryPendingAfterAmbiguousTransport,
      clearPending,
      clearPendingIf,
      hasAmbiguousOutcomeProtected,
      hasPending,
      isPendingFor,
      getPendingRetentionKind,
      getPendingOp,
      pendingRevision,
    ],
  );
}

export type MasterIdentityPrivilegedMutations = ReturnType<typeof useMasterIdentityPrivilegedMutations>;