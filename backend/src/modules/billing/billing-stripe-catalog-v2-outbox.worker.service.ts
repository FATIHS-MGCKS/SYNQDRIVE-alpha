import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { randomUUID } from 'crypto';
import { RuntimeStatusRegistry } from '@modules/observability/runtime-status.registry';
import { SchedulerLeaderGuardService } from '@shared/scheduler-leader/scheduler-leader-guard.service';
import { BILLING_OUTBOX_WORKER_INTERVAL_MS } from './domain/billing-outbox';
import { isStripeCatalogV2ConsumerEnabled } from './domain/billing-stripe-catalog-v2-consumer';
import { BillingStripeCatalogV2OutboxProcessorService } from './billing-stripe-catalog-v2-outbox.processor.service';

@Injectable()
export class BillingStripeCatalogV2OutboxWorkerService {
  private readonly logger = new Logger(BillingStripeCatalogV2OutboxWorkerService.name);
  private running = false;

  constructor(
    private readonly processor: BillingStripeCatalogV2OutboxProcessorService,
    private readonly leaderGuard: SchedulerLeaderGuardService,
  ) {}

  @Interval(BILLING_OUTBOX_WORKER_INTERVAL_MS)
  async runScheduled(): Promise<void> {
    if (!isStripeCatalogV2ConsumerEnabled()) {
      return;
    }
    if (!this.leaderGuard.shouldRun('billing_stripe_catalog_v2_outbox')) {
      return;
    }
    if (!RuntimeStatusRegistry.getWorkersEnabled()) {
      return;
    }
    await this.runOnce(`stripe-catalog-v2:${randomUUID()}`);
  }

  async runOnce(workerId: string) {
    if (!isStripeCatalogV2ConsumerEnabled()) {
      return { processed: 0, skipped: true as const };
    }
    if (this.running) {
      return { processed: 0, skipped: true as const };
    }

    this.running = true;
    try {
      const results = await this.processor.processPendingBatch(workerId);
      const synced = results.filter((row) => row.outcome === 'synced').length;
      const skipped = results.filter((row) => row.outcome === 'skipped').length;
      const retried = results.filter((row) => row.outcome === 'retry').length;
      const deadLetter = results.filter((row) => row.outcome === 'dead_letter').length;
      if (synced > 0 || skipped > 0 || retried > 0 || deadLetter > 0) {
        this.logger.log(
          `Stripe catalog v2 worker ${workerId}: synced=${synced} skipped=${skipped} retry=${retried} deadLetter=${deadLetter}`,
        );
      }
      return { processed: results.length, skipped: false as const, results };
    } finally {
      this.running = false;
    }
  }
}