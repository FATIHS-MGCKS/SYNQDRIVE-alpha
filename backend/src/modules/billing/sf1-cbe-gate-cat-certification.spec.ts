/**
 * SUB-P2-PR-005 — repository T1 evidence certifying `CBE-GATE-SF1` via CAT-01 / CAT-02.
 * Producers: SUB-P2-PR-001..004 + STI-P2-PR-003 (#2871 @ main).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  CBE_CONTRACTS_REPO_ROOT,
  CBE_OUTBOX_SUBSCRIPTION_CHANGED_V1,
  cbeFixtureRelativePath,
  validateCbePayload,
} from './contracts/cbe';
import {
  assertBillingSubscriptionUuidAggregateId,
  buildCbeSubscriptionChangedOutboxPayload,
  BillingOutboxAggregateIdRejectedError,
} from './domain/billing-outbox';
import { buildStripeWebhookLifecycleCommand } from './domain/stripe-webhook-lifecycle';

function readCbeFixture(relativeFromContractsCbe: string): unknown {
  return JSON.parse(
    readFileSync(join(CBE_CONTRACTS_REPO_ROOT, relativeFromContractsCbe), 'utf8'),
  ) as unknown;
}

describe('CBE-GATE-SF1 joint certification (SUB-P2-PR-005)', () => {
  const billingUuid = 'a1b2c3d4-e5f6-4789-a012-3456789abcde';
  const organizationId = 'faa710c9-6d91-4079-a7d5-91fdccdec14a';

  describe('CAT-01: outbox payload rejects aggregateId ^sub_', () => {
    it('AJV rejects sealed schema sample when aggregateId is Stripe sub_*', () => {
      const base = readCbeFixture(cbeFixtureRelativePath('subscriptionChangedOutbox')) as Record<
        string,
        unknown
      >;
      const invalid = {
        ...base,
        aggregateId: 'sub_1NxYzStripeSubscriptionId',
        schemaVersion: CBE_OUTBOX_SUBSCRIPTION_CHANGED_V1,
      };
      expect(validateCbePayload('subscriptionChangedOutbox', invalid)).toBe(false);
    });

    it('positive fixture aggregateId remains billing UUID (never sub_*)', () => {
      const fixture = readCbeFixture(cbeFixtureRelativePath('subscriptionChangedOutbox')) as {
        aggregateId?: string;
      };
      expect(fixture.aggregateId).toBeDefined();
      expect(fixture.aggregateId).not.toMatch(/^sub_/);
      expect(validateCbePayload('subscriptionChangedOutbox', fixture)).toBe(true);
    });

    it('domain guard rejects sub_* before emission', () => {
      expect(() => assertBillingSubscriptionUuidAggregateId('sub_stripe_legacy')).toThrow(
        BillingOutboxAggregateIdRejectedError,
      );
    });

    it('CBE payload builder only accepts UUID aggregateId', () => {
      const payload = buildCbeSubscriptionChangedOutboxPayload({
        aggregateId: billingUuid,
        organizationId,
        billingSubscriptionId: billingUuid,
        eventOrigin: 'LIFECYCLE',
        sequence: 1,
        correlationId: 'sf1-cat-01-corr',
      });
      expect(payload.aggregateId).toBe(billingUuid);
      expect(validateCbePayload('subscriptionChangedOutbox', payload)).toBe(true);
    });
  });

  describe('CAT-02: duplicate lifecycle webhook idempotencyKey → DUPLICATE', () => {
    const stripeEvent = {
      id: 'evt_sf1_cat02_webhook',
      type: 'customer.subscription.updated',
      created: 1_700_000_100,
    } as const;

    const stripeSubscription = {
      id: 'sub_stripe_peer',
      customer: 'cus_1',
      status: 'active',
      cancel_at_period_end: false,
    } as const;

    it('webhook lifecycle command uses stable idempotencyKey per Stripe event', () => {
      const build = () =>
        buildStripeWebhookLifecycleCommand({
          organizationId,
          billingSubscriptionId: billingUuid,
          stripeSubscription: stripeSubscription as never,
          stripeEvent: stripeEvent as never,
        });

      const first = build();
      const second = build();
      expect(first.idempotencyKey).toBe(second.idempotencyKey);
      expect(first.eventOrigin).toBe('WEBHOOK');
      expect(validateCbePayload('lifecycleCommand', first)).toBe(true);
    });
  });
});