export function buildStripeDiscountCouponIdempotencyKey(input: {
  billingDiscountId: string;
  revision: number;
  validTo: string | null | undefined;
  operation: string;
}): string {
  const endsAt = input.validTo ?? 'none';
  return `sti-discount-coupon:${input.billingDiscountId}:r${input.revision}:${input.operation}:${endsAt}`;
}

export function buildStripeSubscriptionDiscountIdempotencyKey(input: {
  billingDiscountId: string;
  revision: number;
  operation: string;
}): string {
  return `sti-discount-subscription:${input.billingDiscountId}:r${input.revision}:${input.operation}`;
}

export function buildStripePauseCollectionIdempotencyKey(input: {
  billingSubscriptionId: string;
  revision: number;
}): string {
  return `sti-discount-pause:${input.billingSubscriptionId}:r${input.revision}`;
}