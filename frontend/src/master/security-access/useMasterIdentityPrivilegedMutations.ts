import { useCallback, useMemo, useRef, useState } from 'react';
import {
  authDispatchIdentityAllowsStepUpRetry,
  authDispatchIdentityUnchanged,
  captureAuthRequestDispatchIdentity,
  type AuthRequestDispatchIdentity,
} from '../../lib/auth-api-transport';
import {
  classifyPrivilegedMutationFailure,
  shouldClearPrivilegedMutation,
  type PrivilegedMutationFailureKind,
} from './master-security-privileged-retry';
import { claimMasterStepUpRetryOwner } from '../master-step-up-retry-scope';
import type { MasterIdentityPendingOp } from './master-identity-privileged-admission';
import {
  cloneSecurityPrivilegedOp,
  executeSecurityPrivilegedMutation,
  type MasterSecurityPrivilegedPendingOp,
} from './master-security-governance-admission';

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

function assertPreDispatch(
  pending: StoredPending,
  mode: 'initial' | 'step-up-retry' | 'ambiguous-retry',
): void {
  if (!pending.assertStillAdmitted()) {
    throw new Error('IDENTITY_ADMISSION_STALE');
  }
  const authOk =
    mode === 'step-up-retry'
      ? authDispatchIdentityAllowsStepUpRetry(pending.authIdentity)
      : authDispatchIdentityUnchanged(pending.authIdentity);
  if (!authOk) {
    throw new Error('IDENTITY_AUTH_DISPATCH_CHANGED');
  }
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
      touchPending();
    }
  }, [touchPending]);

  const clearPendingIf = useCallback((predicate: (op: MasterSecurityPrivilegedPendingOp) => boolean) => {
    const pending = pendingRef.current;
    if (pending && predicate(pending.op)) {
      pendingRef.current = null;
      touchPending();
    }
  }, [touchPending]);

  const isPendingFor = useCallback(
    (predicate: (op: MasterSecurityPrivilegedPendingOp) => boolean) => {
      const pending = pendingRef.current;
      return Boolean(pending && predicate(pending.op));
    },
    [],
  );

  const runWithStepUp = useCallback(async (request: MasterIdentityPrivilegedRunRequest) => {
    if (inFlightRef.current) {
      throw new Error('IDENTITY_MUTATION_IN_FLIGHT');
    }
  const allowAmbiguous = request.allowAmbiguousRetry ?? request.op.kind !== 'user-delete';
    if (!request.isStepUpRetry && !request.isAmbiguousRetry && pendingRef.current) {
      throw new Error('IDENTITY_MUTATION_PENDING_UNRESOLVED');
    }
    const dispatchMode = request.isStepUpRetry
      ? 'step-up-retry'
      : request.isAmbiguousRetry
        ? 'ambiguous-retry'
        : 'initial';
    const stored: StoredPending = {
      op: cloneSecurityPrivilegedOp(request.op),
      authIdentity: captureAuthRequestDispatchIdentity(),
      assertStillAdmitted: request.assertStillAdmitted,
      onSuccess: request.onSuccess,
      allowAmbiguousRetry: allowAmbiguous,
    };
    inFlightRef.current = true;
    try {
      assertPreDispatch(stored, dispatchMode);
      const result = await executeSecurityPrivilegedMutation(stored.op);
      assertPreDispatch(stored, dispatchMode);
      pendingRef.current = null;
      touchPending();
      if (request.onSuccess) {
        try {
          await request.onSuccess(result);
        } catch {
          /* Refresh failure after authoritative mutation success — do not retain or replay mutation. */
        }
      }
    } catch (err) {
      const failureKind = classifyPrivilegedMutationFailure(err, { allowAmbiguousRetry: allowAmbiguous });
      const retaining = failureKind === 'STEP_UP' || failureKind === 'AMBIGUOUS_TRANSPORT';
      if (retaining && !request.isStepUpRetry && !request.isAmbiguousRetry) {
        if (!request.assertStillAdmitted() || !authDispatchIdentityUnchanged(stored.authIdentity)) {
          pendingRef.current = null;
          touchPending();
        } else {
          pendingRef.current = { ...stored, retentionKind: failureKind };
          touchPending();
          if (failureKind === 'STEP_UP') {
            claimMasterStepUpRetryOwner('identity');
          }
        }
      } else if (
        shouldClearPrivilegedMutation(err) ||
        failureKind === 'DEFINITIVE' ||
        failureKind === 'CLEAR_ENROLLMENT'
      ) {
        pendingRef.current = null;
        touchPending();
      }
      throw err;
    } finally {
      inFlightRef.current = false;
    }
  }, [touchPending]);

  const hasPending = useCallback(() => Boolean(pendingRef.current), []);

  const retryPendingForRetention = useCallback(
    async (expected: 'STEP_UP' | 'AMBIGUOUS_TRANSPORT') => {
      const pending = pendingRef.current;
      if (!pending || pending.retentionKind !== expected) return false;
      const preMode = expected === 'STEP_UP' ? 'step-up-retry' : 'ambiguous-retry';
      try {
        assertPreDispatch(pending, preMode);
      } catch (err) {
        pendingRef.current = null;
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
      pendingRevision,
    ],
  );
}

export type MasterIdentityPrivilegedMutations = ReturnType<typeof useMasterIdentityPrivilegedMutations>;