import {
  isSupportedStripeBillingWebhookEvent,
  mapStripeDisputeStatus,
  requiresOrganizationMapping,
  shouldApplyOutOfOrderUpdate,
  STRIPE_BILLING_WEBHOOK_EVENT_TYPES,
  STRIPE_BILLING_WEBHOOK_FIXTURE_FILES,
} from './stripe-webhook-matrix';

describe('stripe-webhook-matrix domain', () => {
  it('includes all prompt 24 minimum event types', () => {
    const required = [
      'customer.subscription.created',
      'customer.subscription.updated',
      'customer.subscription.deleted',
      'invoice.created',
      'invoice.finalized',
      'invoice.updated',
      'invoice.paid',
      'invoice.payment_failed',
      'invoice.voided',
      'invoice.marked_uncollectible',
      'payment_intent.succeeded',
      'payment_intent.payment_failed',
      'setup_intent.succeeded',
      'payment_method.attached',
      'payment_method.detached',
      'charge.refunded',
      'credit_note.created',
      'charge.dispute.created',
      'charge.dispute.closed',
    ];

    for (const eventType of required) {
      expect(isSupportedStripeBillingWebhookEvent(eventType)).toBe(true);
    }
  });

  it('marks subscription and invoice events as requiring organization mapping', () => {
    expect(requiresOrganizationMapping('invoice.paid')).toBe(true);
    expect(requiresOrganizationMapping('customer.subscription.updated')).toBe(true);
  });

  it('allows newer webhook events to override older ones', () => {
    expect(
      shouldApplyOutOfOrderUpdate({
        incomingEventCreatedAt: 200,
        lastAppliedEventCreatedAt: 100,
      }),
    ).toBe(true);
    expect(
      shouldApplyOutOfOrderUpdate({
        incomingEventCreatedAt: 100,
        lastAppliedEventCreatedAt: 200,
      }),
    ).toBe(false);
  });

  it('maps stripe dispute statuses to local enum values', () => {
    expect(mapStripeDisputeStatus('warning_needs_response')).toBe('WARNING_NEEDS_RESPONSE');
    expect(mapStripeDisputeStatus('won')).toBe('WON');
    expect(mapStripeDisputeStatus('charge_refunded')).toBe('CHARGE_REFUNDED');
  });

  it('includes invoice.updated for hosted URL refresh (ACC-F013)', () => {
    expect(isSupportedStripeBillingWebhookEvent('invoice.updated')).toBe(true);
    expect(requiresOrganizationMapping('invoice.updated')).toBe(true);
  });

  it('covers all 24 matrix types with fixture registry entries (F025)', () => {
    expect(STRIPE_BILLING_WEBHOOK_EVENT_TYPES).toHaveLength(24);
    for (const eventType of STRIPE_BILLING_WEBHOOK_EVENT_TYPES) {
      expect(STRIPE_BILLING_WEBHOOK_FIXTURE_FILES[eventType]?.length).toBeGreaterThan(0);
    }
  });
});
