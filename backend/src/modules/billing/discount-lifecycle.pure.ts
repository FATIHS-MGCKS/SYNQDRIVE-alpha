import type { CbeDiscountProjectionCommandV1 } from './contracts/cbe';
import { DiscountProjectionCommandRejectCode } from './domain/discount-projection-command';

export const DISCOUNT_LIFECYCLE_PERSISTED_ENV = 'DISCOUNT_LIFECYCLE_PERSISTED' as const;

export function isDiscountLifecyclePersistedEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env[DISCOUNT_LIFECYCLE_PERSISTED_ENV] === 'true';
}

export type OutboxIdempotencyReplayVerification =
  | { ok: true }
  | { ok: false; rejectCode: typeof DiscountProjectionCommandRejectCode.CROSS_TENANT_SCOPE_VIOLATION };

/**
 * Fail-closed verification when an outbox row already exists for an idempotency key (IR-029-R2).
 */
export function verifyDiscountProjectionOutboxIdempotencyReplay(params: {
  existingOrganizationId: string;
  existingAggregateId: string;
  existingPayload: unknown;
  expectedOrganizationId: string;
  expectedBillingDiscountId: string;
  expectedBillingSubscriptionId: string;
  incomingCommand: CbeDiscountProjectionCommandV1;
}): OutboxIdempotencyReplayVerification {
  if (params.existingOrganizationId !== params.expectedOrganizationId) {
    return {
      ok: false,
      rejectCode: DiscountProjectionCommandRejectCode.CROSS_TENANT_SCOPE_VIOLATION,
    };
  }
  if (params.existingAggregateId !== params.expectedBillingDiscountId) {
    return {
      ok: false,
      rejectCode: DiscountProjectionCommandRejectCode.CROSS_TENANT_SCOPE_VIOLATION,
    };
  }
  const stored = params.existingPayload as Partial<CbeDiscountProjectionCommandV1> | null;
  if (
    stored?.billingSubscriptionId != null &&
    stored.billingSubscriptionId !== params.expectedBillingSubscriptionId
  ) {
    return {
      ok: false,
      rejectCode: DiscountProjectionCommandRejectCode.CROSS_TENANT_SCOPE_VIOLATION,
    };
  }
  if (stored?.revision != null && stored.revision !== params.incomingCommand.revision) {
    return {
      ok: false,
      rejectCode: DiscountProjectionCommandRejectCode.CROSS_TENANT_SCOPE_VIOLATION,
    };
  }
  return { ok: true };
}

export function discountPercentOffFromBps(percentBps: number | null | undefined): number | undefined {
  if (percentBps == null) {
    return undefined;
  }
  return percentBps / 100;
}