import { Injectable, Logger } from '@nestjs/common';
import { BillingDomainEventOutboxRepository } from './billing-domain-event-outbox.repository';
import { BILLING_OUTBOX_STI_DISCOUNT_PROJECTION_CONSUMER_ID } from './domain/discount-projection-command';
import { BillingDomainEventType } from './domain/billing-domain.events';
import {
  isDiscountProjectionConsumerEnabled,
} from './stripe/discount-projection/discount-projection-consumer';
import { parseDiscountProjectionCommand } from './domain/discount-projection-command';
import type { CbeDiscountProjectionCommandV1 } from './contracts/cbe';
import { StripeDiscountProjectionService } from './stripe/discount-projection/stripe-discount-projection.service';

export type StripeDiscountProjectionOutboxOutcome =
  | 'projected'
  | 'skipped'
  | 'retry'
  | 'dead_letter';

@Injectable()
export class BillingStripeDiscountProjectionOutboxProcessorService {
  private readonly logger = new Logger(BillingStripeDiscountProjectionOutboxProcessorService.name);

  constructor(
    private readonly repository: BillingDomainEventOutboxRepository,
    private readonly projection: StripeDiscountProjectionService,
  ) {}

  async processPendingBatch(workerId: string, limit?: number) {
    if (!isDiscountProjectionConsumerEnabled()) {
      return [];
    }

    const claimed = await this.repository.claimPendingDeliveries(
      limit,
      workerId,
      BILLING_OUTBOX_STI_DISCOUNT_PROJECTION_CONSUMER_ID,
    );

    const results: Array<{ deliveryId: string; outcome: StripeDiscountProjectionOutboxOutcome }> =
      [];

    for (const delivery of claimed) {
      results.push({
        deliveryId: delivery.id,
        outcome: await this.processClaimedDelivery(delivery),
      });
    }

    return results;
  }

  private async processClaimedDelivery(
    delivery: Awaited<
      ReturnType<BillingDomainEventOutboxRepository['claimPendingDeliveries']>
    >[number],
  ): Promise<StripeDiscountProjectionOutboxOutcome> {
    if (delivery.outboxEvent.eventType !== BillingDomainEventType.DISCOUNT_PROJECTION_COMMAND) {
      await this.repository.markDeliveryDelivered(delivery.id, delivery.outboxEventId);
      return 'skipped';
    }

    const parsed = parseDiscountProjectionCommand(delivery.outboxEvent.payload);
    if (!parsed.ok) {
      await this.repository.markDeliveryRetry(
        delivery.id,
        delivery.outboxEventId,
        parsed.rejectCode,
      );
      return 'retry';
    }

    try {
      const result = await this.projection.executeCommand(
        parsed.command as CbeDiscountProjectionCommandV1,
      );
      if (result.ok) {
        await this.repository.markDeliveryDelivered(delivery.id, delivery.outboxEventId);
        return 'projected';
      }
      if (result.retryable) {
        const retry = await this.repository.markDeliveryRetry(
          delivery.id,
          delivery.outboxEventId,
          `${result.failureCode}:${result.message}`,
        );
        return retry.outcome === 'dead_letter' ? 'dead_letter' : 'retry';
      }
      await this.repository.markDeliveryDelivered(delivery.id, delivery.outboxEventId);
      this.logger.warn(
        `Discount projection permanent failure ${delivery.id}: ${result.failureCode}`,
      );
      return 'projected';
    } catch (error) {
      const message = error instanceof Error ? error.message : 'discount_projection_error';
      const retry = await this.repository.markDeliveryRetry(
        delivery.id,
        delivery.outboxEventId,
        message,
      );
      return retry.outcome === 'dead_letter' ? 'dead_letter' : 'retry';
    }
  }
}