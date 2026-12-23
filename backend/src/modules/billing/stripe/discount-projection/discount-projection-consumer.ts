export const STRIPE_DISCOUNT_PROJECTION_CONSUMER_ENABLED_ENV =
  'STRIPE_DISCOUNT_PROJECTION_CONSUMER_ENABLED' as const;

/** STI-P2-PR-010 — default off; CAT-03 financial activation stays gated until merge + evidence. */
export function isDiscountProjectionConsumerEnabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return env[STRIPE_DISCOUNT_PROJECTION_CONSUMER_ENABLED_ENV] === 'true';
}