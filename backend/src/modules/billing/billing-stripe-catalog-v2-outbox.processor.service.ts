import { Injectable, Logger } from '@nestjs/common';
import { BillingDomainEventOutboxRepository } from './billing-domain-event-outbox.repository';
import { StripeCatalogSyncService } from './stripe-catalog-sync.service';
import {
  isStripeCatalogV2ConsumerEnabled,
  parsePriceVersionPublishedV2Payload,
  shouldDispatchStripeCatalogSync,
} from './domain/billing-stripe-catalog-v2-consumer';

export type StripeCatalogV2OutboxOutcome =
  | 'synced'
  | 'skipped'
  | 'retry'
  | 'dead_letter';

@Injectable()
export class BillingStripeCatalogV2OutboxProcessorService {
  private readonly logger = new Logger(BillingStripeCatalogV2OutboxProcessorService.name);

  constructor(
    private readonly repository: BillingDomainEventOutboxRepository,
    private readonly catalogSync: StripeCatalogSyncService,
  ) {}

  async processPendingBatch(workerId: string, limit?: number) {
    if (!isStripeCatalogV2ConsumerEnabled()) {
      return [];
    }

    const claimed = await this.repository.claimPendingStripeCatalogV2OutboxEvents(
      workerId,
      limit,
    );
    const results: Array<{ outboxEventId: string; outcome: StripeCatalogV2OutboxOutcome }> = [];

    for (const event of claimed) {
      results.push({
        outboxEventId: event.id,
        outcome: await this.processClaimedEvent(event),
      });
    }

    return results;
  }

  private async processClaimedEvent(
    event: Awaited<
      ReturnType<BillingDomainEventOutboxRepository['claimPendingStripeCatalogV2OutboxEvents']>
    >[number],
  ): Promise<StripeCatalogV2OutboxOutcome> {
    const parsed = parsePriceVersionPublishedV2Payload(event.payload);
    if (!parsed) {
      await this.repository.markStripeCatalogV2OutboxRetry(event.id, 'invalid_payload_v2');
      return 'retry';
    }

    if (!shouldDispatchStripeCatalogSync(parsed.externalTarget)) {
      await this.repository.markStripeCatalogV2OutboxSkipped(
        event.id,
        parsed.externalTarget.reason,
      );
      return 'skipped';
    }

    try {
      await this.catalogSync.syncPriceVersion({
        priceVersionId: parsed.priceVersionId,
        stripeMode: parsed.externalTarget.stripeMode,
      });
      await this.repository.markStripeCatalogV2OutboxPublished(event.id);
      return 'synced';
    } catch (error) {
      const message = error instanceof Error ? error.message : 'stripe_catalog_v2_sync_failed';
      this.logger.warn(`Stripe catalog v2 outbox ${event.id} failed: ${message}`);
      const result = await this.repository.markStripeCatalogV2OutboxRetry(event.id, message);
      return result.outcome === 'dead_letter' ? 'dead_letter' : 'retry';
    }
  }
}