import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { randomUUID } from 'crypto';
import { RuntimeStatusRegistry } from '@modules/observability/runtime-status.registry';
import { SchedulerLeaderGuardService } from '@shared/scheduler-leader/scheduler-leader-guard.service';
import { BILLING_OUTBOX_WORKER_INTERVAL_MS } from './domain/billing-outbox';
import { SubscriptionScheduledPriceAssignmentExecutorService } from './subscription-scheduled-price-assignment.executor.service';

@Injectable()
export class SubscriptionScheduledPriceAssignmentWorkerService {
  private readonly logger = new Logger(SubscriptionScheduledPriceAssignmentWorkerService.name);
  private running = false;

  constructor(
    private readonly executor: SubscriptionScheduledPriceAssignmentExecutorService,
    private readonly leaderGuard: SchedulerLeaderGuardService,
  ) {}

  @Interval(BILLING_OUTBOX_WORKER_INTERVAL_MS)
  async runScheduled(): Promise<void> {
    if (!this.leaderGuard.shouldRun('billing_scheduled_price_assignment')) return;
    if (!RuntimeStatusRegistry.getWorkersEnabled()) {
      return;
    }
    await this.runOnce(`scheduler:${randomUUID()}`);
  }

  async runOnce(workerId: string) {
    if (this.running) {
      return { processed: 0, skipped: true as const };
    }

    this.running = true;
    try {
      const { processed } = await this.executor.runDueAssignments();
      if (processed > 0) {
        this.logger.log(
          `Scheduled price assignment worker ${workerId}: processed=${processed}`,
        );
      }
      return { processed, skipped: false as const };
    } finally {
      this.running = false;
    }
  }
}