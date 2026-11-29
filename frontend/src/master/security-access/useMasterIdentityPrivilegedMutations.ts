import { useCallback, useMemo, useRef, useState } from 'react';
import {
  authDispatchIdentityAllowsStepUpRetry,
  authDispatchIdentityUnchanged,
  captureAuthRequestDispatchIdentity,
  type AuthRequestDispatchIdentity,
} from '../../lib/auth-api-transport';
import {
  shouldClearPendingIamMutation,
  shouldRetainPendingIamMutation,
} from '../organizations/master-organization-iam-mutation';
import { claimMasterStepUpRetryOwner } from '../master-step-up-retry-scope';
import {
  cloneIdentityPendingOp,
  executeIdentityPrivilegedMutation,
  type MasterIdentityPendingOp,
} from './master-identity-privileged-admission';

export type MasterIdentityPrivilegedRunRequest = {
  op: MasterIdentityPendingOp;
  assertStillAdmitted: () => boolean;
  onSuccess?: (result: unknown) => void | Promise<void>;
  isStepUpRetry?: boolean;
};

type StoredPending = {
  op: MasterIdentityPendingOp;
  authIdentity: AuthRequestDispatchIdentity;
  assertStillAdmitted: () => boolean;
  onSuccess?: (result: unknown) => void | Promise<void>;
};

function assertPreDispatch(pending: StoredPending, mode: 'initial' | 'step-up-retry'): void {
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

  const clearPendingIf = useCallback((predicate: (op: MasterIdentityPendingOp) => boolean) => {
    const pending = pendingRef.current;
    if (pending && predicate(pending.op)) {
      pendingRef.current = null;
      touchPending();
    }
  }, [touchPending]);

  const isPendingFor = useCallback(
    (predicate: (op: MasterIdentityPendingOp) => boolean) => {
      const pending = pendingRef.current;
      return Boolean(pending && predicate(pending.op));
    },
    [],
  );

  const runWithStepUp = useCallback(async (request: MasterIdentityPrivilegedRunRequest) => {
    if (inFlightRef.current) {
      throw new Error('IDENTITY_MUTATION_IN_FLIGHT');
    }
    const dispatchMode = request.isStepUpRetry ? 'step-up-retry' : 'initial';
    const stored: StoredPending = {
      op: cloneIdentityPendingOp(request.op),
      authIdentity: captureAuthRequestDispatchIdentity(),
      assertStillAdmitted: request.assertStillAdmitted,
      onSuccess: request.onSuccess,
    };
    inFlightRef.current = true;
    try {
      assertPreDispatch(stored, dispatchMode);
      const result = await executeIdentityPrivilegedMutation(stored.op);
      assertPreDispatch(stored, dispatchMode);
      pendingRef.current = null;
      touchPending();
      if (request.onSuccess) await request.onSuccess(result);
    } catch (err) {
      if (shouldRetainPendingIamMutation(err)) {
        if (!request.isStepUpRetry) {
          if (!request.assertStillAdmitted()) {
            pendingRef.current = null;
            touchPending();
          } else if (!authDispatchIdentityUnchanged(stored.authIdentity)) {
            pendingRef.current = null;
            touchPending();
          } else {
            pendingRef.current = stored;
            touchPending();
            claimMasterStepUpRetryOwner('identity');
          }
        }
      } else if (shouldClearPendingIamMutation(err) || !shouldRetainPendingIamMutation(err)) {
        pendingRef.current = null;
        touchPending();
      }
      throw err;
    } finally {
      inFlightRef.current = false;
    }
  }, [touchPending]);

  const hasPending = useCallback(() => Boolean(pendingRef.current), []);

  const retryPendingAfterStepUp = useCallback(async () => {
    const pending = pendingRef.current;
    if (!pending) return false;
    try {
      assertPreDispatch(pending, 'step-up-retry');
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
      isStepUpRetry: true,
    });
    return true;
  }, [runWithStepUp, touchPending]);

  return useMemo(
    () => ({
      runWithStepUp,
      retryPendingAfterStepUp,
      clearPending,
      clearPendingIf,
      hasPending,
      isPendingFor,
      pendingRevision,
    }),
    [
      runWithStepUp,
      retryPendingAfterStepUp,
      clearPending,
      clearPendingIf,
      hasPending,
      isPendingFor,
      pendingRevision,
    ],
  );
}

export type MasterIdentityPrivilegedMutations = ReturnType<typeof useMasterIdentityPrivilegedMutations>;