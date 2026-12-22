import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import { StripeWebhookLifecycleAdapterService } from './stripe-webhook-lifecycle-adapter.service';
import {
  STRIPE_DUNNING_RETRY_AUTHORITY,
  buildPaymentFailureEvidenceFromInvoice,
} from './domain/stripe-opd01-provider-evidence';

describe('JA-STI-06 OPD-01 provider evidence (ACC-JA-STI-06)', () => {
  it('uses SUB lifecycle ingress for failure evidence (no STI dunning scheduler / suspension)', async () => {
    const lifecycle = { ingestLifecycleCommand: jest.fn().mockResolvedValue({ status: 'ACCEPTED' }) };
    const stripeBilling = {
      findBillingSubscriptionByStripeSubscriptionId: jest.fn().mockResolvedValue({
        id: 'a1b2c3d4-e5f6-4789-a012-3456789abcde',
        organizationId: 'faa710c9-6d91-4079-a7d5-91fdccdec14a',
      }),
    };
    const configService = {
      get: jest.fn().mockImplementation((key: string) => {
        if (key === 'stripe.webhookLifecycleAdapterEnabled') return true;
        if (key === 'stripe.opd01ProviderEvidenceEnabled') return true;
        return undefined;
      }),
    } as unknown as ConfigService;

    const adapter = new StripeWebhookLifecycleAdapterService(
      configService,
      lifecycle as never,
      stripeBilling as never,
    );

    const invoice = {
      id: 'in_1',
      customer: 'cus_1',
      subscription: 'sub_1',
      status: 'open',
      amount_due: 1000,
      amount_paid: 0,
      currency: 'eur',
      attempt_count: 1,
      next_payment_attempt: 1_800_000_000,
    } as unknown as Stripe.Invoice;

    const event = {
      id: 'evt_inv_failed',
      type: 'invoice.payment_failed',
      created: 1_752_614_500,
    } as Stripe.Event;

    const evidence = buildPaymentFailureEvidenceFromInvoice(invoice, event);
    const organizationId = 'faa710c9-6d91-4079-a7d5-91fdccdec14a';
    const outcome = await adapter.emitOpd01ProviderSettlementEvidence({
      organizationId,
      stripeSubscriptionId: 'sub_1',
      stripeEvent: event,
      evidence,
    });

    expect(outcome.path).toBe('lifecycle');
    expect(lifecycle.ingestLifecycleCommand).toHaveBeenCalledWith(
      expect.objectContaining({
        commandName: 'SyncProviderIdentifiers',
        organizationId,
        billingSubscriptionId: 'a1b2c3d4-e5f6-4789-a012-3456789abcde',
      }),
    );
    expect(evidence.retryAuthority).toBe(STRIPE_DUNNING_RETRY_AUTHORITY);
  });

  it('does not emit OPD-01 evidence when lifecycle adapter reports legacy path', async () => {
    const lifecycle = { ingestLifecycleCommand: jest.fn() };
    const stripeBilling = {
      findBillingSubscriptionByStripeSubscriptionId: jest.fn(),
    };
    const configService = {
      get: jest.fn().mockImplementation((key: string) => {
        if (key === 'stripe.webhookLifecycleAdapterEnabled') return false;
        return undefined;
      }),
    } as unknown as ConfigService;

    const adapter = new StripeWebhookLifecycleAdapterService(
      configService,
      lifecycle as never,
      stripeBilling as never,
    );

    const outcome = await adapter.emitOpd01ProviderSettlementEvidence({
      organizationId: 'org-a',
      stripeSubscriptionId: 'sub_1',
      stripeEvent: { id: 'evt_1', type: 'invoice.payment_failed', created: 1 } as Stripe.Event,
      evidence: {
        schemaVersion: 'cbe.sti.opd01-provider-settlement-evidence.v1',
        evidenceType: 'PAYMENT_FAILURE',
        retryAuthority: STRIPE_DUNNING_RETRY_AUTHORITY,
        stripeWebhookType: 'invoice.payment_failed',
        stripeInvoiceId: 'in_1',
        stripePaymentIntentId: null,
        stripeSubscriptionId: 'sub_1',
        stripeCustomerId: 'cus_1',
        invoiceAttemptCount: 1,
        nextPaymentAttemptAt: null,
        amountDueMinor: 100,
        amountPaidMinor: 0,
        currency: 'eur',
        invoiceStatus: 'open',
        paymentIntentStatus: null,
        lastPaymentErrorCode: null,
        lastPaymentErrorMessage: null,
        providerRetryScheduled: false,
        observedAt: new Date().toISOString(),
      },
    });

    expect(outcome).toEqual({ path: 'legacy' });
    expect(lifecycle.ingestLifecycleCommand).not.toHaveBeenCalled();
  });
});