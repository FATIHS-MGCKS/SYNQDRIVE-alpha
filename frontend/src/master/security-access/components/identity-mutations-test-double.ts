import { vi } from 'vitest';
import type { MasterIdentityPrivilegedRunRequest, MasterIdentityPrivilegedMutations } from '../useMasterIdentityPrivilegedMutations';
import { executeSecurityPrivilegedMutation } from '../master-security-governance-admission';

/** Delegates privileged ops to mocked `api` for component tests (no step-up). */
export function createIdentityMutationsTestDouble(): MasterIdentityPrivilegedMutations {
  const runWithStepUp = vi.fn(async (request: MasterIdentityPrivilegedRunRequest) => {
    const result = await executeSecurityPrivilegedMutation(request.op);
    if (request.onSuccess) await request.onSuccess(result);
  });
  return {
    runWithStepUp,
    retryPendingAfterStepUp: vi.fn(async () => false),
    retryPendingAfterAmbiguousTransport: vi.fn(async () => false),
    clearPending: vi.fn(),
    clearPendingIf: vi.fn(),
    hasAmbiguousOutcomeProtected: vi.fn(() => false),
    hasPending: vi.fn(() => false),
    isPendingFor: vi.fn(() => false),
    getPendingRetentionKind: vi.fn(() => null),
    getPendingOp: vi.fn(() => null),
    pendingRevision: 0,
  };
}