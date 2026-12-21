const CUSTOMER_IDEMPOTENCY_PREFIX = 'synqdrive-sti-customer-v1';

/** Stable Stripe Idempotency-Key for per-organization customer provisioning (STI-F008). */
export function buildStripeCustomerIdempotencyKey(organizationId: string): string {
  const orgId = organizationId.trim();
  return `${CUSTOMER_IDEMPOTENCY_PREFIX}-${orgId}`;
}