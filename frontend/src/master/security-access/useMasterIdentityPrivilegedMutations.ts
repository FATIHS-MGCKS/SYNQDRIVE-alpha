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
  onSuccess?: (result: unknown) => void | Promise<void>;
  allowAmbiguousRetry: boolean;
  retentionKind?: PrivilegedMutationFailureKind;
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
    if (pendingRef.current) {
      pendingRef.current = null;
      releaseIdentityStepUpOwner();
      touchPending();
    }
  }, [touchPending]);

  const clearPendingIf = useCallback(
    (predicate: (op: MasterSecurityPrivilegedPendingOp) => boolean) => {
      const pending = pendingRef.current;
      if (
        pending &&
        pending.retentionKind === 'STEP_UP' &&
        predicate(pending.op)
      ) {
        pendingRef.current = null;
        releaseIdentityStepUpOwner();
        touchPending();
      }
    },
    [touchPending],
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
      };
      touchPending();
      if (failureKind === 'AMBIGUOUS_TRANSPORT' && previousKind === 'STEP_UP') {
        releaseIdentityStepUpOwner();
      }
    },
    [touchPending],
  );

  const runWithStepUp = useCallback(
    async (request: MasterIdentityPrivilegedRunRequest) => {
      if (inFlightRef.current) {
        throw new Error('IDENTITY_MUTATION_IN_FLIGHT');
      }
      const allowAmbiguous = request.allowAmbiguousRetry ?? request.op.kind !== 'user-delete';
      if (request.op.kind === 'user-delete') {
        assertGovernedDeletionDispatchAllowed(request.op.userId);
      }
      const isRetry = Boolean(request.isStepUpRetry || request.isAmbiguousRetry);
      if (!isRetry && pendingRef.current) {
        throw new Error('IDENTITY_MUTATION_PENDING_UNRESOLVED');
      }
      if (isRetry && !pendingRef.current) {
        throw new Error('IDENTITY_MUTATION_PENDING_UNRESOLVED');
      }

      const dispatchMode: DispatchMode = request.isStepUpRetry
        ? 'step-up-retry'
        : request.isAmbiguousRetry
          ? 'ambiguous-retry'
          : 'initial';

      const envelope = isRetry
        ? {
            ...pendingRef.current!,
            onSuccess: request.onSuccess ?? pendingRef.current!.onSuccess,
          }
        : {
            op: cloneSecurityPrivilegedOp(request.op),
            authIdentity: captureAuthRequestDispatchIdentity(),
            assertStillAdmitted: request.assertStillAdmitted,
            onSuccess: request.onSuccess,
            allowAmbiguousRetry: allowAmbiguous,
          };

      inFlightRef.current = true;
      try {
        assertPreDispatch(envelope, dispatchMode);
        const result = await executeSecurityPrivilegedMutation(envelope.op);
        assertPreDispatch(envelope, dispatchMode);
        pendingRef.current = null;
        releaseIdentityStepUpOwner();
        touchPending();
        if (request.onSuccess) {
          try {
            await request.onSuccess(result);
          } catch {
            /* Refresh failure after authoritative mutation success — do not retain or replay mutation. */
          }
        }
      } catch (err) {
        if (
          request.op.kind === 'user-delete' &&
          isAmbiguousPrivilegedTransportFailure(err)
        ) {
          recordDeletionUncertainFromEnvelope(envelope.op, envelope.authIdentity);
          pendingRef.current = null;
          releaseIdentityStepUpOwner();
          touchPending();
          throw err;
        }

        const failureKind = classifyPrivilegedMutationFailure(err, {
          allowAmbiguousRetry: allowAmbiguous,
        });
        const retaining = failureKind === 'STEP_UP' || failureKind === 'AMBIGUOUS_TRANSPORT';

        if (retaining) {
          const admissionOk = envelope.assertStillAdmitted();
          const authOk = authAllowsPendingRetain(envelope, dispatchMode, failureKind);
          if (!admissionOk || !authOk) {
            pendingRef.current = null;
            releaseIdentityStepUpOwner();
            touchPending();
          } else {
            try {
              retainPending(envelope, failureKind);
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
        pendingRef.current = null;
        releaseIdentityStepUpOwner();
        touchPending();
        if (err instanceof Error && err.message === 'IDENTITY_AUTH_DISPATCH_CHANGED') {
          throw err;
        }
        throw new Error('IDENTITY_ADMISSION_STALE');
      }
      await runWithStepUp({
        op: pending.op,
        assertStillAdmitted: pending.assertStillAdmitted,
        onSuccess: pending.onSuccess,
        allowAmbiguousRetry: pending.allowAmbiguousRetry,
        isStepUpRetry: expected === 'STEP_UP',
        isAmbiguousRetry: expected === 'AMBIGUOUS_TRANSPORT',
      });
      return true;
    },
    [runWithStepUp, touchPending],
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
      hasPending,
      isPendingFor,
      getPendingRetentionKind,
      getPendingOp,
      pendingRevision,
    ],
  );
}

export type MasterIdentityPrivilegedMutations = ReturnType<typeof useMasterIdentityPrivilegedMutations>;