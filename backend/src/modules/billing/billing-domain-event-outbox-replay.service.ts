import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BillingDomainEventOutboxDeliveryStatus } from '@prisma/client';
import { BillingAuditService } from './billing-audit.service';
import { BillingDomainEventOutboxProcessorService } from './billing-domain-event-outbox.processor.service';
import { BillingDomainEventOutboxRepository } from './billing-domain-event-outbox.repository';
import { BILLING_OUTBOX_PRIMARY_CONSUMER_ID } from './domain/billing-outbox';
import { BillingStripeMetricsService } from './observability/billing-stripe-metrics.service';

export const BillingOutboxReplayErrorCode = {
  NOT_DEAD_LETTER: 'BILLING_OUTBOX_REPLAY_NOT_DEAD_LETTER',
  WRONG_CONSUMER: 'BILLING_OUTBOX_REPLAY_WRONG_CONSUMER',
  REASON_REQUIRED: 'BILLING_OUTBOX_REPLAY_REASON_REQUIRED',
} as const;

@Injectable()
export class BillingDomainEventOutboxReplayService {
  constructor(
    private readonly outboxRepo: BillingDomainEventOutboxRepository,
    private readonly processor: BillingDomainEventOutboxProcessorService,
    private readonly audit: BillingAuditService,
    private readonly metrics: BillingStripeMetricsService,
  ) {}

  async replayPrimaryDeadLetter(input: {
    deliveryId: string;
    actorUserId?: string | null;
    reason: string;
    idempotencyKey?: string | null;
  }) {
    const reason = input.reason?.trim();
    if (!reason) {
      throw new BadRequestException({
        code: BillingOutboxReplayErrorCode.REASON_REQUIRED,
        message: BillingOutboxReplayErrorCode.REASON_REQUIRED,
      });
    }

    const row = await this.outboxRepo.findDeliveryById(input.deliveryId);
    if (!row) {
      throw new NotFoundException('Billing domain event outbox delivery not found');
    }
    if (row.consumerId !== BILLING_OUTBOX_PRIMARY_CONSUMER_ID) {
      throw new BadRequestException({
        code: BillingOutboxReplayErrorCode.WRONG_CONSUMER,
        message: 'Only billing.primary consumer deliveries can be replayed through this API',
      });
    }
    if (row.status !== BillingDomainEventOutboxDeliveryStatus.DEAD_LETTER) {
      throw new BadRequestException({
        code: BillingOutboxReplayErrorCode.NOT_DEAD_LETTER,
        message: 'Only dead-letter deliveries can be replayed',
      });
    }

    const lockOwner = `replay:${input.actorUserId ?? 'system'}:${input.deliveryId}`;
    const claimed = await this.outboxRepo.claimPrimaryDeadLetterDeliveryForReplay(
      input.deliveryId,
      lockOwner,
    );
    if (!claimed) {
      throw new BadRequestException('Delivery could not be claimed for replay');
    }

    const outcome = await this.processor.processClaimedDelivery(claimed);

    await this.audit.log({
      organizationId: claimed.outboxEvent.organizationId,
      actorUserId: input.actorUserId,
      action: 'BILLING_OUTBOX_PRIMARY_DEAD_LETTER_REPLAY',
      entityType: 'BillingDomainEventOutboxDelivery',
      entityId: input.deliveryId,
      reason,
      after: {
        outboxEventId: claimed.outboxEventId,
        outcome,
        idempotencyKey: input.idempotencyKey ?? null,
        consumerId: BILLING_OUTBOX_PRIMARY_CONSUMER_ID,
        lockOwner,
      },
    });

    this.metrics.recordOutboxReplay(outcome);

    return {
      deliveryId: input.deliveryId,
      consumerId: BILLING_OUTBOX_PRIMARY_CONSUMER_ID,
      replayed: true,
      outcome,
      organizationId: claimed.outboxEvent.organizationId,
    };
  }
}