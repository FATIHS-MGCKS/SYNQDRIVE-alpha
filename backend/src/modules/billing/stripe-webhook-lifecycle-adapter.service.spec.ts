import { ConfigService } from '@nestjs/config';
import { StripeWebhookLifecycleAdapterService } from './stripe-webhook-lifecycle-adapter.service';

describe('StripeWebhookLifecycleAdapterService', () => {
  const lifecycle = { ingestLifecycleCommand: jest.fn() };
  const stripeBilling = {
    findBillingSubscriptionByStripeSubscriptionId: jest.fn(),
    findBillingSubscriptionByIdAndOrganization: jest.fn(),
  };

  const configService = {
    get: jest.fn(),
  } as unknown as ConfigService;

  let service: StripeWebhookLifecycleAdapterService;

  beforeEach(() => {
    jest.clearAllMocks();
    (configService.get as jest.Mock).mockImplementation((key: string) => {
      if (key === 'stripe.opd01ProviderEvidenceEnabled') return true;
      return undefined;
    });
    service = new StripeWebhookLifecycleAdapterService(
      configService,
      lifecycle as never,
      stripeBilling as never,
    );
  });

  it('returns legacy path when adapter flag is off', async () => {
    (configService.get as jest.Mock).mockReturnValue(false);

    const outcome = await service.applyStripeSubscriptionFromWebhook({
      organizationId: 'org-1',
      subscription: { id: 'sub_1', status: 'active' } as never,
      event: { id: 'evt_webhook_0001', type: 'customer.subscription.updated', created: 1 } as never,
    });

    expect(outcome).toEqual({ path: 'legacy' });
    expect(lifecycle.ingestLifecycleCommand).not.toHaveBeenCalled();
  });

  it('ingests lifecycle command when adapter is enabled', async () => {
    (configService.get as jest.Mock).mockReturnValue(true);
    stripeBilling.findBillingSubscriptionByStripeSubscriptionId.mockResolvedValue({
      id: 'a1b2c3d4-e5f6-4789-a012-3456789abcde',
      organizationId: 'org-1',
    });
    lifecycle.ingestLifecycleCommand.mockResolvedValue({ status: 'ACCEPTED' });

    const outcome = await service.applyStripeSubscriptionFromWebhook({
      organizationId: 'faa710c9-6d91-4079-a7d5-91fdccdec14a',
      subscription: { id: 'sub_1', customer: 'cus_1', status: 'active' } as never,
      event: { id: 'evt_webhook_0001', type: 'customer.subscription.updated', created: 1 } as never,
    });

    expect(outcome.path).toBe('lifecycle');
    expect(lifecycle.ingestLifecycleCommand).toHaveBeenCalledWith(
      expect.objectContaining({
        commandName: 'ApplyStripeSubscriptionProjection',
        eventOrigin: 'WEBHOOK',
      }),
    );
  });

  it('ingests SyncProviderIdentifiers command for OPD-01 payment failure evidence', async () => {
    (configService.get as jest.Mock).mockImplementation((key: string) => {
      if (key === 'stripe.webhookLifecycleAdapterEnabled') return true;
      if (key === 'stripe.opd01ProviderEvidenceEnabled') return true;
      return undefined;
    });
    stripeBilling.findBillingSubscriptionByStripeSubscriptionId.mockResolvedValue({
      id: 'a1b2c3d4-e5f6-4789-a012-3456789abcde',
      organizationId: 'org-1',
    });
    lifecycle.ingestLifecycleCommand.mockResolvedValue({ status: 'ACCEPTED' });

    const outcome = await service.emitOpd01ProviderSettlementEvidence({
      organizationId: 'faa710c9-6d91-4079-a7d5-91fdccdec14a',
      stripeSubscriptionId: 'sub_1',
      stripeEvent: { id: 'evt_fail_1', type: 'invoice.payment_failed', created: 100 } as never,
      evidence: {
        schemaVersion: 'cbe.sti.opd01-provider-settlement-evidence.v1',
        evidenceType: 'PAYMENT_FAILURE',
        retryAuthority: 'STRIPE_SMART_RETRY',
        stripeWebhookType: 'invoice.payment_failed',
        stripeInvoiceId: 'in_1',
        stripePaymentIntentId: null,
        stripeSubscriptionId: 'sub_1',
        stripeCustomerId: 'cus_1',
        invoiceAttemptCount: 1,
        nextPaymentAttemptAt: '2026-01-01T00:00:00.000Z',
        amountDueMinor: 100,
        amountPaidMinor: 0,
        currency: 'eur',
        invoiceStatus: 'open',
        paymentIntentStatus: null,
        lastPaymentErrorCode: 'card_declined',
        lastPaymentErrorMessage: 'declined',
        providerRetryScheduled: true,
        observedAt: '2026-01-01T00:00:00.000Z',
      },
    });

    expect(outcome.path).toBe('lifecycle');
    expect(lifecycle.ingestLifecycleCommand).toHaveBeenCalledWith(
      expect.objectContaining({
        commandName: 'SyncProviderIdentifiers',
        payload: expect.objectContaining({
          opd01ProviderSettlementEvidence: expect.objectContaining({
            evidenceType: 'PAYMENT_FAILURE',
            retryAuthority: 'STRIPE_SMART_RETRY',
          }),
        }),
      }),
    );
  });
});