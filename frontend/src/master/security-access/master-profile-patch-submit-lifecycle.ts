import { parseHttpErrorCodeFromUnknown, parseHttpErrorStatusFromUnknown } from '../../lib/http-error-code';

/** Preserve frozen submit intent for same-key retry (network / ambiguous server outcomes). */
export function shouldRetainProfileSubmitIntentOnError(err: unknown): boolean {
  const code = parseHttpErrorCodeFromUnknown(err);
  const status = parseHttpErrorStatusFromUnknown(err);
  if (code === 'STEP_UP_REQUIRED' || (err instanceof Error && err.message.includes('STEP_UP_REQUIRED'))) {
    return true;
  }
  if (code === 'OPERATION_IDEMPOTENCY_CONFLICT' || code === 'BAD_REQUEST' || status === 400) {
    return false;
  }
  if (err instanceof Error && err.message.includes('OPERATION_IDEMPOTENCY_CONFLICT')) {
    return false;
  }
  if (status != null && status >= 400 && status < 500 && status !== 408 && status !== 429) {
    return false;
  }
  return true;
}