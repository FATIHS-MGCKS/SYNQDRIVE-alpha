import { Injectable, Logger } from '@nestjs/common';
import { BillingDomainEventOutboxRepository } from './billing-domain-event-outbox.repository';
import { StripeCatalogSyncService } from './stripe-catalog-sync.service';
import {
  isStripeCatalogV2ConsumerEnabled,
  parsePriceVersionPublishedV2Payload,
  resolveStripeCatalogExternalTarget,
  shouldDispatchStripeCatalogSync,
} from './domain/billing-stripe-catalog-v2-consumer';
import {
  assertWorkerRuntimeMatchesPayloadTarget,
  StripeCatalogPublishManifestErrorCode,
} from './domain/stripe-catalog-publish-manifest';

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
      assertWorkerRuntimeMatchesPayloadTarget({
        payloadTarget: parsed.externalTarget,
        runtimeTarget: resolveStripeCatalogExternalTarget(process.env),
      });
      await this.catalogSync.validateOutboxPublishManifest(parsed);
    } catch (error) {
      const extracted = this.extractManifestError(error);
      await this.repository.markStripeCatalogV2OutboxRetry(
        event.id,
        `${extracted.code}:${extracted.message}`,
      );
      return extracted.code.includes('POISON') ? 'skipped' : 'retry';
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

  private extractManifestError(error: unknown): { code: string; message: string } {
    if (error && typeof error === 'object' && 'getResponse' in error) {
      const response = (error as { getResponse: () => unknown }).getResponse();
      if (response && typeof response === 'object') {
        const row = response as { code?: string; message?: string };
        if (row.code) {
          return {
            code: String(row.code),
            message: String(row.message ?? row.code),
          };
        }
      }
    }
    if (error && typeof error === 'object' && 'code' in error) {
      return {
        code: String((error as { code: string }).code),
        message: error instanceof Error ? error.message : String((error as { code: string }).code),
      };
    }
    return {
      code: StripeCatalogPublishManifestErrorCode.INVALID_SHAPE,
      message: error instanceof Error ? error.message : StripeCatalogPublishManifestErrorCode.INVALID_SHAPE,
    };
  }
}