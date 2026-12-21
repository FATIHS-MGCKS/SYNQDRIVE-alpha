import { BillingStatus } from '@prisma/client';
import {
  mapStripeInvoiceStatus,
  mapStripeSubscriptionStatus,
} from './stripe-status.mapper';

describe('stripe-status.mapper', () => {
  it('maps cancel_at_period_end to cancel_scheduled display (ACC-F021-DISPLAY-CONTRACT)', () => {
    const mapped = mapStripeSubscriptionStatus('active', { cancelAtPeriodEnd: true });
    expect(mapped.domainStatus).toBe('CANCEL_SCHEDULED');
    expect(mapped.displayState).toBe('cancel_scheduled');
    expect(mapped.billingStatus).toBe(BillingStatus.ACTIVE);
  });

  it('maps active subscription', () => {
    expect(mapStripeSubscriptionStatus('active')).toEqual({
      domainStatus: 'ACTIVE',
      billingStatus: BillingStatus.ACTIVE,
      attentionRequired: false,
      displayState: 'active',
    });
  });

  it('maps past_due with attention', () => {
    expect(mapStripeSubscriptionStatus('past_due').attentionRequired).toBe(true);
    expect(mapStripeSubscriptionStatus('past_due').displayState).toBe('past_due');
  });

  it('maps unpaid to payment_failed display', () => {
    expect(mapStripeSubscriptionStatus('unpaid').displayState).toBe('payment_failed');
  });

  it('maps invoice paid status', () => {
    expect(mapStripeInvoiceStatus('paid')).toBe('PAID');
  });
});
