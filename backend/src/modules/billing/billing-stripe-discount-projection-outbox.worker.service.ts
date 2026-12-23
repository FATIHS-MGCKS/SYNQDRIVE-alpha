import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { randomUUID } from 'crypto';
import { RuntimeStatusRegistry } from '@modules/observability/runtime-status.registry';
import { SchedulerLeaderGuardService } from '@shared/scheduler-leader/scheduler-leader-guard.service';
import { BILLING_OUTBOX_WORKER_INTERVAL_MS } from './domain/billing-outbox';
import { isDiscountProjectionConsumerEnabled } from './stripe/discount-projection/discount-projection-consumer';
import { BillingStripeDiscountProjectionOutboxProcessorService } from './billing-stripe-discount-projection-outbox.processor.service';

@Injectable()
export class BillingStripeDiscountProjectionOutboxWorkerService {
  private readonly logger = new Logger(BillingStripeDiscountProjectionOutboxWorkerService.name);
  private running = false;

  constructor(
    private readonly processor: BillingStripeDiscountProjectionOutboxProcessorService,
    private readonly leaderGuard: SchedulerLeaderGuardService,
  ) {}

  @Interval(BILLING_OUTBOX_WORKER_INTERVAL_MS)
  async runScheduled(): Promise<void> {
    if (!isDiscountProjectionConsumerEnabled()) {
      return;
    }
    if (!this.leaderGuard.shouldRun('billing_stripe_discount_projection_outbox')) {
      return;
    }
    if (!RuntimeStatusRegistry.getWorkersEnabled()) {
      return;
    }
    await this.runOnce(`stripe-discount-projection:${randomUUID()}`);
  }

  async runOnce(workerId: string) {
    if (!isDiscountProjectionConsumerEnabled()) {
      return { processed: 0, skipped: true as const };
    }
    if (this.running) {
      return { processed: 0, skipped: true as const };
    }

    this.running = true;
    try {
      const results = await this.processor.processPendingBatch(workerId);
      const projected = results.filter((row) => row.outcome === 'projected').length;
      const skipped = results.filter((row) => row.outcome === 'skipped').length;
      const retried = results.filter((row) => row.outcome === 'retry').length;
      const deadLetter = results.filter((row) => row.outcome === 'dead_letter').length;
      if (projected > 0 || skipped > 0 || retried > 0 || deadLetter > 0) {
        this.logger.log(
          `Discount projection worker ${workerId}: projected=${projected} skipped=${skipped} retry=${retried} deadLetter=${deadLetter}`,
        );
      }
      return { processed: results.length, skipped: false as const, results };
    } finally {
      this.running = false;
    }
  }
}