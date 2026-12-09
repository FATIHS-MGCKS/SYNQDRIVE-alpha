import { describe, expect, it } from 'vitest';
import {
  isAmbiguousPrivilegedTransportFailure,
  shouldRetainPrivilegedMutation,
} from './master-security-privileged-retry';

describe('master-security-privileged-retry', () => {
  it('retains STEP_UP_REQUIRED', () => {
    expect(shouldRetainPrivilegedMutation(new Error('[STEP_UP_REQUIRED] API error 403'))).toBe(true);
  });

  it('does not retain definitive USER_DELETION_BLOCKED', () => {
    expect(
      shouldRetainPrivilegedMutation({ response: { data: { code: 'USER_DELETION_BLOCKED' } }, status: 400 }),
    ).toBe(false);
  });

  it('retains ambiguous 503 when allowed', () => {
    expect(shouldRetainPrivilegedMutation(new Error('API error 503'))).toBe(true);
  });

  it('does not retain ambiguous failure when deletion replay disabled', () => {
    expect(shouldRetainPrivilegedMutation({ status: 503 }, { allowAmbiguousRetry: false })).toBe(false);
  });

  it('classifies network TypeError as ambiguous transport', () => {
    expect(isAmbiguousPrivilegedTransportFailure(new TypeError('Failed to fetch'))).toBe(true);
  });
});