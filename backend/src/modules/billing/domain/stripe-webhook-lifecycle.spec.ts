import {
  buildStripeWebhookLifecycleCommand,
  resolveBillingSubscriptionIdFromStripeSubscription,
} from './stripe-webhook-lifecycle';
import { StripeSubscriptionOrchestratorMetadataKeys } from './stripe-subscription-orchestrator';

const BILLING_SUB_ID = 'a1b2c3d4-e5f6-4789-a012-3456789abcde';
const ORG_ID = 'faa710c9-6d91-4079-a7d5-91fdccdec14a';

describe('stripe-webhook-lifecycle domain', () => {
  it('resolves billing subscription id from Stripe metadata', () => {
    expect(
      resolveBillingSubscriptionIdFromStripeSubscription({
        id: 'sub_1',
        metadata: {
          [StripeSubscriptionOrchestratorMetadataKeys.subscriptionId]: BILLING_SUB_ID,
        },
      } as never),
    ).toBe(BILLING_SUB_ID);
  });

  it('builds sealed ApplyStripeSubscriptionProjection command (CAT-01)', () => {
    const command = buildStripeWebhookLifecycleCommand({
      organizationId: ORG_ID,
      billingSubscriptionId: BILLING_SUB_ID,
      stripeSubscription: {
        id: 'sub_stripe_1',
        customer: 'cus_1',
        status: 'active',
        cancel_at_period_end: true,
      } as never,
      stripeEvent: {
        id: 'evt_webhook_0001',
        type: 'customer.subscription.updated',
        created: 1_700_000_000,
      } as never,
    });

    expect(command.commandName).toBe('ApplyStripeSubscriptionProjection');
    expect(command.eventOrigin).toBe('WEBHOOK');
    expect(command.stripeEventId).toBe('evt_webhook_0001');
    expect(command.providerFinancialFacts?.displayState).toBe('cancel_scheduled');
    expect(command.providerFinancialFacts?.domainStatus).toBe('CANCEL_SCHEDULED');
    expect(command.billingSubscriptionId).toBe(BILLING_SUB_ID);
    expect(command.billingSubscriptionId).not.toMatch(/^sub_/);
  });

  it('derives stable idempotencyKey for duplicate webhook delivery (CAT-02)', () => {
    const stripeEvent = {
      id: 'evt_dup_delivery',
      type: 'customer.subscription.updated',
      created: 1_700_000_200,
    } as const;

    const inputs = {
      organizationId: ORG_ID,
      billingSubscriptionId: BILLING_SUB_ID,
      stripeSubscription: {
        id: 'sub_stripe_dup',
        customer: 'cus_1',
        status: 'active',
        cancel_at_period_end: false,
      } as never,
      stripeEvent: stripeEvent as never,
    };

    const a = buildStripeWebhookLifecycleCommand(inputs);
    const b = buildStripeWebhookLifecycleCommand(inputs);
    expect(a.idempotencyKey).toBe(b.idempotencyKey);
  });
});