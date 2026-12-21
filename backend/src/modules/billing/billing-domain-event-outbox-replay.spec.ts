import { BadRequestException, NotFoundException } from '@nestjs/common';
import { BillingDomainEventOutboxDeliveryStatus } from '@prisma/client';
import { BillingDomainEventOutboxReplayService } from './billing-domain-event-outbox-replay.service';
import { BILLING_OUTBOX_PRIMARY_CONSUMER_ID } from './domain/billing-outbox';

describe('BillingDomainEventOutboxReplayService (ACC-F018-DLQ-REPLAY)', () => {
  const deliveryId = 'delivery-dl-1';
  const outboxEvent = {
    id: 'outbox-1',
    organizationId: 'org-1',
    eventType: 'SUBSCRIPTION_CHANGED',
    aggregateType: 'BillingSubscription',
    aggregateId: 'sub-1',
    payload: { payloadVersion: 1 },
    payloadVersion: 1,
    occurredAt: new Date(),
    status: 'DEAD_LETTER',
    idempotencyKey: 'idem-1',
  };

  const baseDelivery = {
    id: deliveryId,
    consumerId: BILLING_OUTBOX_PRIMARY_CONSUMER_ID,
    outboxEventId: outboxEvent.id,
    retryCount: 5,
    status: BillingDomainEventOutboxDeliveryStatus.DEAD_LETTER,
    outboxEvent,
  };

  const outboxRepo = {
    findDeliveryById: jest.fn(),
    claimPrimaryDeadLetterDeliveryForReplay: jest.fn(),
  };
  const processor = {
    processClaimedDelivery: jest.fn(),
  };
  const audit = { log: jest.fn() };
  const metrics = { recordOutboxReplay: jest.fn() };

  let service: BillingDomainEventOutboxReplayService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new BillingDomainEventOutboxReplayService(
      outboxRepo as never,
      processor as never,
      audit as never,
      metrics as never,
    );
  });

  it('rejects replay without reason', async () => {
    await expect(
      service.replayPrimaryDeadLetter({ deliveryId, reason: '  ', actorUserId: 'admin-1' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects non-primary consumer deliveries', async () => {
    outboxRepo.findDeliveryById.mockResolvedValue({
      ...baseDelivery,
      consumerId: 'billing.email',
    });
    await expect(
      service.replayPrimaryDeadLetter({
        deliveryId,
        reason: 'operator_recovery',
        actorUserId: 'admin-1',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('replays dead-letter primary delivery with audit and metrics', async () => {
    outboxRepo.findDeliveryById.mockResolvedValueOnce(baseDelivery);
    outboxRepo.claimPrimaryDeadLetterDeliveryForReplay.mockResolvedValue({
      ...baseDelivery,
      status: BillingDomainEventOutboxDeliveryStatus.PROCESSING,
      retryCount: 0,
    });
    processor.processClaimedDelivery.mockResolvedValue('delivered');

    const result = await service.replayPrimaryDeadLetter({
      deliveryId,
      reason: 'operator_recovery',
      actorUserId: 'admin-1',
      idempotencyKey: 'replay-key-1',
    });

    expect(outboxRepo.claimPrimaryDeadLetterDeliveryForReplay).toHaveBeenCalledWith(
      deliveryId,
      expect.stringContaining('replay:admin-1'),
    );
    expect(processor.processClaimedDelivery).toHaveBeenCalled();
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'BILLING_OUTBOX_PRIMARY_DEAD_LETTER_REPLAY',
        reason: 'operator_recovery',
      }),
    );
    expect(metrics.recordOutboxReplay).toHaveBeenCalledWith('delivered');
    expect(result).toMatchObject({ replayed: true, outcome: 'delivered', organizationId: 'org-1' });
  });

  it('throws when delivery is missing', async () => {
    outboxRepo.findDeliveryById.mockResolvedValue(null);
    await expect(
      service.replayPrimaryDeadLetter({
        deliveryId,
        reason: 'operator_recovery',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});