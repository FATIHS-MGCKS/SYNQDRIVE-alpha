import {
  BillingDomainEventOutboxDeliveryStatus,
  BillingDomainEventOutboxStatus,
} from '@prisma/client';
import {
  BILLING_OUTBOX_PAYLOAD_VERSION,
  BillingOutboxAggregateIdRejectedError,
  assertBillingSubscriptionUuidAggregateId,
  buildBillingOutboxIdempotencyKey,
  buildCbeSubscriptionChangedOutboxPayload,
  buildVersionedBillingOutboxPayload,
  computeBillingOutboxNextRetryAt,
  isBillingOutboxUuidAggregateIdEnabled,
  resolveSubscriptionChangedOutboxAggregateId,
  resolveSubscriptionLifecycleOutboxEvent,
  sanitizeBillingOutboxPayload,
  shouldSkipOutboundSyncForSubscriptionChanged,
} from './billing-outbox';
import { SubscriptionStatus } from './billing-domain.types';
import { BillingDomainEventType } from './billing-domain.events';

describe('billing-outbox domain', () => {
  it('builds versioned payload without stripe object keys', () => {
    const payload = buildVersionedBillingOutboxPayload({
      organizationId: 'org-1',
      payment_intent: { id: 'pi_secret' },
      amountCents: 1200,
    });

    expect(payload.payloadVersion).toBe(BILLING_OUTBOX_PAYLOAD_VERSION);
    expect(payload).not.toHaveProperty('payment_intent');
    expect(payload.amountCents).toBe(1200);
  });

  it('strips stripe object keys from payload', () => {
    const payload = sanitizeBillingOutboxPayload({
      invoice: { id: 'in_1', total: 1000 },
      amountCents: 1200,
    });
    expect(payload).not.toHaveProperty('invoice');
    expect(payload.amountCents).toBe(1200);
  });

  it('maps subscription activation to activated outbox event', () => {
    expect(
      resolveSubscriptionLifecycleOutboxEvent({
        fromStatus: SubscriptionStatus.TRIALING,
        toStatus: SubscriptionStatus.ACTIVE,
      }),
    ).toBe(BillingDomainEventType.SUBSCRIPTION_ACTIVATED);
  });

  it('computes exponential retry delay', () => {
    const first = computeBillingOutboxNextRetryAt(1, new Date('2026-07-15T00:00:00.000Z'));
    const second = computeBillingOutboxNextRetryAt(2, new Date('2026-07-15T00:00:00.000Z'));
    expect(second.getTime() - first.getTime()).toBeGreaterThan(0);
  });

  it('builds stable idempotency keys', () => {
    expect(buildBillingOutboxIdempotencyKey(['payment', 'pi_1', 'event'])).toBe(
      'payment:pi_1:event',
    );
  });

  it('detects BILLING_OUTBOX_UUID_AGGREGATE_ID flag', () => {
    expect(isBillingOutboxUuidAggregateIdEnabled({} as NodeJS.ProcessEnv)).toBe(false);
    expect(
      isBillingOutboxUuidAggregateIdEnabled({
        BILLING_OUTBOX_UUID_AGGREGATE_ID: 'true',
      } as NodeJS.ProcessEnv),
    ).toBe(true);
  });

  it('rejects Stripe sub_* for subscription-changed aggregateId (CAT-01)', () => {
    expect(() => assertBillingSubscriptionUuidAggregateId('sub_123')).toThrow(
      BillingOutboxAggregateIdRejectedError,
    );
    expect(() =>
      resolveSubscriptionChangedOutboxAggregateId({
        billingSubscriptionId: 'a1b2c3d4-e5f6-4789-a012-3456789abcde',
        legacyStripeSubscriptionId: 'sub_stripe',
        preferLegacyStripeAggregateId: true,
      }),
    ).toThrow(BillingOutboxAggregateIdRejectedError);
  });

  it('builds sealed CBE subscription-changed payload with webhook skipOutboundSync', () => {
    const payload = buildCbeSubscriptionChangedOutboxPayload({
      aggregateId: 'a1b2c3d4-e5f6-4789-a012-3456789abcde',
      organizationId: 'faa710c9-6d91-4079-a7d5-91fdccdec14a',
      billingSubscriptionId: 'a1b2c3d4-e5f6-4789-a012-3456789abcde',
      eventOrigin: 'WEBHOOK',
      sequence: 1,
      correlationId: 'corr-outbox-0001',
    });
    expect(payload.schemaVersion).toBe('cbe.outbox.subscription-changed.v1');
    expect(payload.skipOutboundSync).toBe(true);
    expect(shouldSkipOutboundSyncForSubscriptionChanged('LIFECYCLE')).toBe(false);
  });
});
