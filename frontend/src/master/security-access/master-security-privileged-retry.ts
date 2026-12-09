import {
  shouldClearPendingIamMutation,
  shouldRetainPendingIamMutation,
} from '../organizations/master-organization-iam-mutation';
import { parseHttpErrorCodeFromUnknown, parseHttpErrorStatusFromUnknown } from '../../lib/http-error-code';

const DEFINITIVE_CLIENT_CODES = new Set([
  'OPERATION_IDEMPOTENCY_KEY_INVALID',
  'GOVERNED_REASON_REQUIRED',
  'GLOBAL_ACCOUNT_TRANSITION_BLOCKED',
  'GLOBAL_ACCOUNT_NOT_ACTIVE',
  'PRIVILEGED_TARGET_POLICY_DENY',
  'SELF_TARGET_POLICY_DENY',
  'USER_DELETION_BLOCKED',
  'IDENTITY_ADMISSION_STALE',
  'IDENTITY_AUTH_DISPATCH_CHANGED',
  'IDENTITY_MUTATION_IN_FLIGHT',
  'IAM_MUTATION_IN_FLIGHT',
]);

export function isAmbiguousPrivilegedTransportFailure(err: unknown): boolean {
  const status = parseHttpErrorStatusFromUnknown(err);
  if (status == null) {
    return err instanceof TypeError || (err instanceof Error && /fetch|network/i.test(err.message));
  }
  return status === 408 || status === 429 || status >= 500;
}

export type PrivilegedMutationFailureKind =
  | 'STEP_UP'
  | 'AMBIGUOUS_TRANSPORT'
  | 'DEFINITIVE'
  | 'CLEAR_ENROLLMENT';

export function classifyPrivilegedMutationFailure(
  err: unknown,
  options?: { allowAmbiguousRetry?: boolean },
): PrivilegedMutationFailureKind {
  if (shouldClearPendingIamMutation(err)) return 'CLEAR_ENROLLMENT';
  if (shouldRetainPendingIamMutation(err)) return 'STEP_UP';
  const code = parseHttpErrorCodeFromUnknown(err);
  const status = parseHttpErrorStatusFromUnknown(err);
  if (code && DEFINITIVE_CLIENT_CODES.has(code)) return 'DEFINITIVE';
  if (status === 400 || status === 403 || status === 404 || status === 409) {
    if (code === 'STEP_UP_REQUIRED') return 'STEP_UP';
    return 'DEFINITIVE';
  }
  const allowAmbiguous = options?.allowAmbiguousRetry !== false;
  if (allowAmbiguous && isAmbiguousPrivilegedTransportFailure(err)) return 'AMBIGUOUS_TRANSPORT';
  return 'DEFINITIVE';
}

export function shouldRetainPrivilegedMutation(
  err: unknown,
  options?: { allowAmbiguousRetry?: boolean },
): boolean {
  const kind = classifyPrivilegedMutationFailure(err, options);
  return kind === 'STEP_UP' || kind === 'AMBIGUOUS_TRANSPORT';
}

export function shouldClearPrivilegedMutation(err: unknown): boolean {
  return shouldClearPendingIamMutation(err);
}