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

export function shouldRetainPrivilegedMutation(
  err: unknown,
  options?: { allowAmbiguousRetry?: boolean },
): boolean {
  if (shouldRetainPendingIamMutation(err)) return true;
  const code = parseHttpErrorCodeFromUnknown(err);
  const status = parseHttpErrorStatusFromUnknown(err);
  if (code && DEFINITIVE_CLIENT_CODES.has(code)) return false;
  if (status === 400 || status === 403 || status === 404 || status === 409) {
    if (code === 'STEP_UP_REQUIRED') return true;
    if (status === 409 && code?.includes('CONFLICT')) return false;
    return false;
  }
  const allowAmbiguous = options?.allowAmbiguousRetry !== false;
  return allowAmbiguous && isAmbiguousPrivilegedTransportFailure(err);
}

export function shouldClearPrivilegedMutation(err: unknown): boolean {
  return shouldClearPendingIamMutation(err);
}