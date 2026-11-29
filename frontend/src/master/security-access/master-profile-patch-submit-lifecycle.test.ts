import { describe, expect, it } from 'vitest';
import { shouldRetainProfileSubmitIntentOnError } from './master-profile-patch-submit-lifecycle';

describe('shouldRetainProfileSubmitIntentOnError', () => {
  it('retains on ambiguous network failure', () => {
    expect(shouldRetainProfileSubmitIntentOnError(new Error('fetch failed'))).toBe(true);
    expect(shouldRetainProfileSubmitIntentOnError({ status: 503 })).toBe(true);
  });

  it('retains on STEP_UP_REQUIRED', () => {
    expect(shouldRetainProfileSubmitIntentOnError(new Error('[STEP_UP_REQUIRED] MFA'))).toBe(true);
  });

  it('clears on definitive client validation failure', () => {
    expect(shouldRetainProfileSubmitIntentOnError(new Error('API error 400 [BAD_REQUEST]'))).toBe(false);
    expect(
      shouldRetainProfileSubmitIntentOnError(new Error('[OPERATION_IDEMPOTENCY_CONFLICT] duplicate')),
    ).toBe(false);
  });
});