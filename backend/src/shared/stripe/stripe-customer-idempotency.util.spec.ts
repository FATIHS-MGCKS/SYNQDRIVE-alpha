import { buildStripeCustomerIdempotencyKey } from './stripe-customer-idempotency.util';

describe('stripe-customer-idempotency.util', () => {
  it('builds stable per-organization idempotency keys (ACC-F008-CUSTOMER-RACE)', () => {
    const key = buildStripeCustomerIdempotencyKey('org-abc');
    expect(key).toBe('synqdrive-sti-customer-v1-org-abc');
    expect(buildStripeCustomerIdempotencyKey('org-abc')).toBe(key);
  });
});