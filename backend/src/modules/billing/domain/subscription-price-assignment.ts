import { buildBillingOutboxIdempotencyKey } from './billing-outbox';

export const SubscriptionPriceAssignmentErrorCode = {
  SCHEDULED_ASSIGNMENT_STALE: 'SCHEDULED_ASSIGNMENT_STALE',
} as const;

export type SubscriptionPriceAssignmentErrorCode =
  (typeof SubscriptionPriceAssignmentErrorCode)[keyof typeof SubscriptionPriceAssignmentErrorCode];

export function buildSubscriptionPriceAssignmentOutboxIdempotencyKey(input: {
  subscriptionId: string;
  subscriptionItemId: string;
  targetPriceVersionId: string;
  assignAt: Date;
}): string {
  return buildBillingOutboxIdempotencyKey([
    'sub-price-version',
    input.subscriptionId,
    input.subscriptionItemId,
    input.targetPriceVersionId,
    input.assignAt.toISOString(),
  ]);
}

export function buildScheduledPriceVersionExecutionCommandKey(subscriptionItemId: string): string {
  return `scheduled-price-version-exec:${subscriptionItemId}`;
}