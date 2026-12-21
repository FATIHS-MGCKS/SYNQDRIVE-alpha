import { SubscriptionStatus } from './billing-domain.types';
import { BillingDomainEventType } from './billing-domain.events';
import { sanitizeBillingAuditPayload } from './billing-command';
import {
  assertValidCbePayload,
  CBE_OUTBOX_SUBSCRIPTION_CHANGED_V1,
  type CbeEventOrigin,
  type CbeSubscriptionChangedOutboxPayloadV1,
} from '../contracts/cbe';

export const BILLING_OUTBOX_PAYLOAD_VERSION = 1 as const;
export const BILLING_OUTBOX_PRIMARY_CONSUMER_ID = 'billing.primary' as const;
export const BILLING_OUTBOX_EMAIL_CONSUMER_ID = 'billing.email' as const;
/** @deprecated use BILLING_OUTBOX_PRIMARY_CONSUMER_ID */
export const BILLING_OUTBOX_DEFAULT_CONSUMER_ID = BILLING_OUTBOX_PRIMARY_CONSUMER_ID;
export const BILLING_OUTBOX_DEFAULT_CONSUMER_IDS = [
  BILLING_OUTBOX_PRIMARY_CONSUMER_ID,
  BILLING_OUTBOX_EMAIL_CONSUMER_ID,
] as const;
export const BILLING_OUTBOX_MAX_RETRIES = 5;
export const BILLING_OUTBOX_RETRY_BASE_MS = 1_000;
export const BILLING_OUTBOX_BATCH_SIZE = 25;
export const BILLING_OUTBOX_WORKER_INTERVAL_MS = 30_000;

const STRIPE_OBJECT_KEYS = new Set([
  'object',
  'raw',
  'stripeObject',
  'payment_intent',
  'charge',
  'customer',
  'subscription',
  'invoice',
  'lines',
  'metadata',
]);

export const BillingOutboxTransactionalEventType = {
  SUBSCRIPTION_CREATED: BillingDomainEventType.SUBSCRIPTION_CREATED,
  SUBSCRIPTION_ACTIVATED: BillingDomainEventType.SUBSCRIPTION_ACTIVATED,
  SUBSCRIPTION_CHANGED: BillingDomainEventType.SUBSCRIPTION_CHANGED,
  SUBSCRIPTION_CANCEL_SCHEDULED: BillingDomainEventType.SUBSCRIPTION_CANCEL_SCHEDULED,
  SUBSCRIPTION_CANCELLED: BillingDomainEventType.SUBSCRIPTION_CANCELLED,
  TRIAL_ENDING: BillingDomainEventType.TRIAL_ENDING,
  PAYMENT_METHOD_MISSING: BillingDomainEventType.PAYMENT_METHOD_MISSING,
  INVOICE_FINALIZED: BillingDomainEventType.INVOICE_FINALIZED,
  PAYMENT_SUCCEEDED: BillingDomainEventType.PAYMENT_SUCCEEDED,
  PAYMENT_FAILED: BillingDomainEventType.PAYMENT_FAILED,
  INVOICE_OVERDUE: BillingDomainEventType.INVOICE_OVERDUE,
  REFUND_CREATED: BillingDomainEventType.REFUND_CREATED,
  CREDIT_NOTE_CREATED: BillingDomainEventType.CREDIT_NOTE_CREATED,
} as const;

export function buildBillingOutboxIdempotencyKey(parts: string[]): string {
  return parts.filter(Boolean).join(':');
}

export function sanitizeBillingOutboxPayload<T extends Record<string, unknown>>(payload: T): T {
  const sanitized = sanitizeBillingAuditPayload(payload) as Record<string, unknown>;
  const next: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(sanitized)) {
    if (STRIPE_OBJECT_KEYS.has(key)) {
      continue;
    }
    next[key] = value;
  }
  return next as T;
}

export function buildVersionedBillingOutboxPayload<T extends Record<string, unknown>>(
  payload: T,
): T & { payloadVersion: number } {
  return sanitizeBillingOutboxPayload({
    ...payload,
    payloadVersion: BILLING_OUTBOX_PAYLOAD_VERSION,
  });
}

export function computeBillingOutboxNextRetryAt(retryCount: number, now = new Date()): Date {
  const delayMs = BILLING_OUTBOX_RETRY_BASE_MS * Math.pow(2, Math.max(0, retryCount - 1));
  return new Date(now.getTime() + delayMs);
}

export function resolveSubscriptionLifecycleOutboxEvent(input: {
  fromStatus: SubscriptionStatus | null;
  toStatus: SubscriptionStatus;
}): string | null {
  if (input.fromStatus == null) {
    return BillingDomainEventType.SUBSCRIPTION_CREATED;
  }
  if (
    input.toStatus === SubscriptionStatus.ACTIVE &&
    input.fromStatus !== SubscriptionStatus.ACTIVE
  ) {
    return BillingDomainEventType.SUBSCRIPTION_ACTIVATED;
  }
  if (input.toStatus === SubscriptionStatus.CANCEL_SCHEDULED) {
    return BillingDomainEventType.SUBSCRIPTION_CANCEL_SCHEDULED;
  }
  if (input.toStatus === SubscriptionStatus.CANCELLED) {
    return BillingDomainEventType.SUBSCRIPTION_CANCELLED;
  }
  if (input.fromStatus !== input.toStatus) {
    return BillingDomainEventType.SUBSCRIPTION_CHANGED;
  }
  return null;
}

export function truncateBillingOutboxError(message: string): string {
  return message.slice(0, 500);
}

/** Event types that trigger a tenant billing notification email. */
export const BILLING_EMAIL_EVENT_TYPES = new Set<string>([
  BillingDomainEventType.SUBSCRIPTION_ACTIVATED,
  BillingDomainEventType.TRIAL_ENDING,
  BillingDomainEventType.SUBSCRIPTION_CHANGED,
  BillingDomainEventType.SUBSCRIPTION_CANCEL_SCHEDULED,
  BillingDomainEventType.SUBSCRIPTION_CANCELLED,
  BillingDomainEventType.INVOICE_FINALIZED,
  BillingDomainEventType.PAYMENT_SUCCEEDED,
  BillingDomainEventType.PAYMENT_FAILED,
  BillingDomainEventType.PAYMENT_METHOD_MISSING,
  BillingDomainEventType.INVOICE_OVERDUE,
  BillingDomainEventType.REFUND_CREATED,
  BillingDomainEventType.CREDIT_NOTE_CREATED,
]);

export function isBillingEmailEventType(eventType: string): boolean {
  return BILLING_EMAIL_EVENT_TYPES.has(eventType);
}

export function buildBillingEmailIdempotencyKey(outboxIdempotencyKey: string): string {
  return `billing-email:${outboxIdempotencyKey}`;
}

export const BILLING_OUTBOX_UUID_AGGREGATE_ID_ENV = 'BILLING_OUTBOX_UUID_AGGREGATE_ID' as const;

const STRIPE_SUBSCRIPTION_AGGREGATE_ID_PREFIX = /^sub_/;
const BILLING_SUBSCRIPTION_UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class BillingOutboxAggregateIdRejectedError extends Error {
  constructor(
    public readonly reason: 'stripe_sub_prefix' | 'invalid_uuid',
  ) {
    super(`Billing outbox aggregateId rejected: ${reason}`);
    this.name = 'BillingOutboxAggregateIdRejectedError';
  }
}

export function isBillingOutboxUuidAggregateIdEnabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return env[BILLING_OUTBOX_UUID_AGGREGATE_ID_ENV] === 'true';
}

export function assertBillingSubscriptionUuidAggregateId(aggregateId: string): void {
  if (STRIPE_SUBSCRIPTION_AGGREGATE_ID_PREFIX.test(aggregateId)) {
    throw new BillingOutboxAggregateIdRejectedError('stripe_sub_prefix');
  }
  if (!BILLING_SUBSCRIPTION_UUID_PATTERN.test(aggregateId)) {
    throw new BillingOutboxAggregateIdRejectedError('invalid_uuid');
  }
}

/**
 * Resolves outbox aggregateId for subscription-changed events.
 * Never returns Stripe `sub_*` ids — even when a legacy Stripe resolver is requested (CAT-01 / OD-CBE-P2-005).
 */
export function resolveSubscriptionChangedOutboxAggregateId(input: {
  billingSubscriptionId: string;
  legacyStripeSubscriptionId?: string | null;
  preferLegacyStripeAggregateId?: boolean;
}): string {
  if (input.preferLegacyStripeAggregateId && input.legacyStripeSubscriptionId) {
    assertBillingSubscriptionUuidAggregateId(input.legacyStripeSubscriptionId);
  }
  assertBillingSubscriptionUuidAggregateId(input.billingSubscriptionId);
  return input.billingSubscriptionId;
}

export function shouldSkipOutboundSyncForSubscriptionChanged(
  eventOrigin: CbeEventOrigin,
): boolean {
  return eventOrigin === 'WEBHOOK';
}

export function buildCbeSubscriptionChangedOutboxPayload(input: {
  aggregateId: string;
  organizationId: string;
  billingSubscriptionId: string;
  eventOrigin: CbeEventOrigin;
  sequence: number;
  correlationId?: string;
  idempotencyKey?: string;
  commercialSnapshot?: Record<string, unknown>;
  skipOutboundSync?: boolean;
}): CbeSubscriptionChangedOutboxPayloadV1 {
  assertBillingSubscriptionUuidAggregateId(input.aggregateId);
  assertBillingSubscriptionUuidAggregateId(input.billingSubscriptionId);
  if (input.sequence < 1) {
    throw new Error('subscription-changed outbox sequence must be >= 1');
  }

  const payload: CbeSubscriptionChangedOutboxPayloadV1 = {
    schemaVersion: CBE_OUTBOX_SUBSCRIPTION_CHANGED_V1,
    eventType: 'SUBSCRIPTION_CHANGED',
    aggregateId: input.aggregateId,
    organizationId: input.organizationId,
    billingSubscriptionId: input.billingSubscriptionId,
    eventOrigin: input.eventOrigin,
    sequence: input.sequence,
    ...(input.correlationId ? { correlationId: input.correlationId } : {}),
    ...(input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : {}),
    ...(input.commercialSnapshot ? { commercialSnapshot: input.commercialSnapshot } : {}),
    skipOutboundSync:
      input.skipOutboundSync ??
      shouldSkipOutboundSyncForSubscriptionChanged(input.eventOrigin),
  };

  assertValidCbePayload('subscriptionChangedOutbox', payload);
  return payload;
}
