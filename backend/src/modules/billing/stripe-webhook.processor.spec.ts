import { ConfigService } from '@nestjs/config';
import { StripeWebhookEventStatus } from '@prisma/client';
import { StripeWebhookProcessorService } from './stripe-webhook.processor';
import { buildStoredWebhookSafePayload } from './stripe-webhook.util';

describe('StripeWebhookProcessorService (ACC-F006)', () => {
  const dispatcher = {
    resolveOrganizationId: jest.fn(),
    dispatch: jest.fn(),
  };

  const prisma = {
    stripeWebhookEvent: {
      findUnique: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
    },
  };

  const configService = {
    get: jest.fn(),
  } as unknown as ConfigService;

  let processor: StripeWebhookProcessorService;

  const sampleEvent = {
    id: 'evt_stuck',
    type: 'invoice.paid',
    created: 1,
    livemode: false,
    data: { object: { id: 'in_1', customer: 'cus_1', status: 'paid' } },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (configService.get as jest.Mock).mockImplementation((key: string) => {
      if (key === 'stripe.webhookReplayEnabled') return true;
      if (key === 'stripe.webhookMappingRetryEnabled') return true;
      return undefined;
    });
    processor = new StripeWebhookProcessorService(
      prisma as never,
      configService,
      dispatcher as never,
    );
    dispatcher.resolveOrganizationId.mockResolvedValue('org-1');
    dispatcher.dispatch.mockResolvedValue({ outcome: 'processed', organizationId: 'org-1' });
    prisma.stripeWebhookEvent.update.mockResolvedValue({});
  });

  it('re-dispatches stored FAILED webhook snapshots', async () => {
    prisma.stripeWebhookEvent.findUnique.mockResolvedValue({
      stripeEventId: 'evt_stuck',
      type: 'invoice.paid',
      status: StripeWebhookEventStatus.FAILED,
      organizationId: 'org-1',
      safePayload: buildStoredWebhookSafePayload(sampleEvent as never, 'org-1'),
    });

    const outcome = await processor.processStoredEvent('evt_stuck');

    expect(outcome).toBe('processed');
    expect(dispatcher.dispatch).toHaveBeenCalled();
    expect(prisma.stripeWebhookEvent.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: StripeWebhookEventStatus.PROCESSED }),
      }),
    );
  });

  it('skips replay when disabled via config flag', async () => {
    (configService.get as jest.Mock).mockImplementation((key: string) =>
      key === 'stripe.webhookReplayEnabled' ? false : true,
    );

    const outcome = await processor.processStoredEvent('evt_stuck');
    expect(outcome).toBe('skipped_disabled');
    expect(dispatcher.dispatch).not.toHaveBeenCalled();
  });

  it('reprocesses UNRESOLVED_MAPPING rows when mapping retry enabled (ACC-F007)', async () => {
    prisma.stripeWebhookEvent.findMany.mockResolvedValue([{ stripeEventId: 'evt_unmap' }]);
    prisma.stripeWebhookEvent.findUnique.mockResolvedValue({
      stripeEventId: 'evt_unmap',
      type: 'customer.subscription.updated',
      status: StripeWebhookEventStatus.UNRESOLVED_MAPPING,
      organizationId: 'org-1',
      safePayload: buildStoredWebhookSafePayload(
        {
          ...sampleEvent,
          id: 'evt_unmap',
          type: 'customer.subscription.updated',
        } as never,
        'org-1',
      ),
    });

    const count = await processor.reprocessUnresolvedMappingEvents(5);

    expect(count).toBe(1);
    expect(dispatcher.dispatch).toHaveBeenCalled();
  });
});