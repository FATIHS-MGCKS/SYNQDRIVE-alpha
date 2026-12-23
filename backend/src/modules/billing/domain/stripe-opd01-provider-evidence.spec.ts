import Stripe from 'stripe';
import {
  STRIPE_DUNNING_RETRY_AUTHORITY,
  buildOpd01ProviderSettlementEvidenceCommand,
  buildPaymentFailureEvidenceFromInvoice,
  buildPaymentSettlementEvidenceFromInvoice,
} from './stripe-opd01-provider-evidence';

describe('stripe-opd01-provider-evidence (ACC-F016-SMART-RETRY-EVIDENCE)', () => {
  const billingSubscriptionId = 'a1b2c3d4-e5f6-4789-a012-3456789abcde';
  const organizationId = 'faa710c9-6d91-4079-a7d5-91fdccdec14a';

  it('documents Stripe Smart Retry as the sole automatic retry authority (STI-F016)', () => {
    const invoice = {
      id: 'in_fail',
      customer: 'cus_1',
      subscription: 'sub_1',
      status: 'open',
      amount_due: 2900,
      amount_paid: 0,
      currency: 'eur',
      attempt_count: 2,
      next_payment_attempt: 1_752_700_000,
    } as unknown as Stripe.Invoice;

    const event = {
      id: 'evt_fail',
      type: 'invoice.payment_failed',
      created: 1_752_614_500,
    } as Stripe.Event;

    const evidence = buildPaymentFailureEvidenceFromInvoice(invoice, event);
    expect(evidence.retryAuthority).toBe(STRIPE_DUNNING_RETRY_AUTHORITY);
    expect(evidence.providerRetryScheduled).toBe(true);
    expect(evidence.nextPaymentAttemptAt).toBe(new Date(1_752_700_000 * 1000).toISOString());
    expect(evidence.invoiceAttemptCount).toBe(2);

    const command = buildOpd01ProviderSettlementEvidenceCommand({
      organizationId,
      billingSubscriptionId,
      stripeSubscriptionId: 'sub_1',
      stripeEvent: event,
      evidence,
    });

    expect(command.commandName).toBe('MarkPastDue');
    expect(command.eventOrigin).toBe('WEBHOOK');
    expect(command.stripeEventId).toBe('evt_fail');
    expect(command.payload?.opd01ProviderSettlementEvidence).toMatchObject({
      evidenceType: 'PAYMENT_FAILURE',
      retryAuthority: STRIPE_DUNNING_RETRY_AUTHORITY,
    });
    expect(command.providerFinancialFacts?.opd01Ingress).toBe(true);
  });

  it('builds settlement evidence on invoice.paid without scheduling retry', () => {
    const invoice = {
      id: 'in_paid',
      customer: 'cus_1',
      parent: { subscription_details: { subscription: 'sub_paid' } },
      status: 'paid',
      amount_due: 0,
      amount_paid: 4900,
      currency: 'eur',
      attempt_count: 1,
      next_payment_attempt: null,
    } as unknown as Stripe.Invoice;

    const event = {
      id: 'evt_paid',
      type: 'invoice.paid',
      created: 1_752_614_600,
    } as Stripe.Event;

    const evidence = buildPaymentSettlementEvidenceFromInvoice(invoice, event);
    expect(evidence.evidenceType).toBe('PAYMENT_SETTLED');
    expect(evidence.providerRetryScheduled).toBe(false);
    expect(evidence.stripeSubscriptionId).toBe('sub_paid');

    const paidCommand = buildOpd01ProviderSettlementEvidenceCommand({
      organizationId,
      billingSubscriptionId,
      stripeSubscriptionId: 'sub_paid',
      stripeEvent: event,
      evidence,
    });
    expect(paidCommand.commandName).toBe('ClearPastDue');
  });
});