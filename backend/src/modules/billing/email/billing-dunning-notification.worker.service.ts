import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { randomUUID } from 'crypto';
import { RuntimeStatusRegistry } from '@modules/observability/runtime-status.registry';
import { SchedulerLeaderGuardService } from '@shared/scheduler-leader/scheduler-leader-guard.service';
import { BillingDunningNotificationProcessorService } from './billing-dunning-notification.processor.service';
import {
  OPD01_DUNNING_NOTIFICATION_LEADER_KEY,
  OPD01_DUNNING_NOTIFICATION_WORKER_INTERVAL_MS,
} from './opd01-dunning-notification.registry';

@Injectable()
export class BillingDunningNotificationWorkerService {
  private readonly logger = new Logger(BillingDunningNotificationWorkerService.name);
  private running = false;

  constructor(
    private readonly processor: BillingDunningNotificationProcessorService,
    private readonly leaderGuard: SchedulerLeaderGuardService,
  ) {}

  @Interval(OPD01_DUNNING_NOTIFICATION_WORKER_INTERVAL_MS)
  async runScheduled(): Promise<void> {
    if (!this.leaderGuard.shouldRun(OPD01_DUNNING_NOTIFICATION_LEADER_KEY)) return;
    if (!RuntimeStatusRegistry.getWorkersEnabled()) {
      return;
    }
    await this.runOnce(`opd01-dunning-notify:${randomUUID()}`);
  }

  async runOnce(workerId: string) {
    if (this.running) {
      return { processed: 0, skipped: true as const };
    }

    this.running = true;
    try {
      const results = await this.processor.processActiveDunningBatch();
      const delivered = results.filter((row) => row.outcome === 'delivered').length;
      const skipped = results.filter((row) =>
        row.outcome === 'skipped_already_sent' || row.outcome === 'skipped_not_sendable',
      ).length;
      const retried = results.filter((row) => row.outcome === 'failed_retryable').length;
      const failed = results.filter((row) => row.outcome === 'failed_dead').length;
      if (delivered > 0 || skipped > 0 || retried > 0 || failed > 0) {
        this.logger.log(
          `OPD-01 dunning notification worker ${workerId}: delivered=${delivered} skipped=${skipped} retry=${retried} dead=${failed}`,
        );
      }
      return { processed: results.length, skipped: false as const, results };
    } finally {
      this.running = false;
    }
  }
}