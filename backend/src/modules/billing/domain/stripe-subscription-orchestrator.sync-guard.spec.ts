import {
  resolveOutboundSyncBillingSubscriptionId,
  shouldSkipOutboundStripeSyncForLifecyclePayload,
} from './stripe-subscription-orchestrator';

const BILLING_SUB_ID = 'a1b2c3d4-e5f6-4789-a012-3456789abcde';

describe('outbound Stripe sync guards (STI-F002 / STI-F003)', () => {
  it('resolves local UUID and rejects Stripe sub_* correlation (ACC-F003-AGGREGATE)', () => {
    expect(
      resolveOutboundSyncBillingSubscriptionId({
        payload: {},
        correlationId: 'sub_stripe_1',
      }),
    ).toBeNull();

    expect(
      resolveOutboundSyncBillingSubscriptionId({
        payload: { billingSubscriptionId: BILLING_SUB_ID },
        correlationId: 'sub_stripe_1',
      }),
    ).toBe(BILLING_SUB_ID);
  });

  it('skips sync for webhook-originated outbox payloads (ACC-F002-LOOP-GUARD)', () => {
    expect(
      shouldSkipOutboundStripeSyncForLifecyclePayload({
        eventOrigin: 'WEBHOOK',
        skipOutboundSync: true,
      }),
    ).toBe(true);

    expect(
      shouldSkipOutboundStripeSyncForLifecyclePayload({
        source: 'customer.subscription.updated',
      }),
    ).toBe(true);

    expect(
      shouldSkipOutboundStripeSyncForLifecyclePayload({
        eventOrigin: 'WEBHOOK',
        providerResyncRequired: true,
      }),
    ).toBe(false);
  });
});