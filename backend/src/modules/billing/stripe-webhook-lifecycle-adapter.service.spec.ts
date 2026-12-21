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
});