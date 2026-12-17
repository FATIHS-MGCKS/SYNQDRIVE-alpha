import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { SchedulerLeaderGuardService } from '@shared/scheduler-leader/scheduler-leader-guard.service';
import { MasterDashboardHistoricalBackfillProcessorService } from './master-dashboard-historical-backfill.processor.service';

@Injectable()
export class MasterDashboardHistoricalBackfillSchedulerService {
  private readonly logger = new Logger(MasterDashboardHistoricalBackfillSchedulerService.name);

  constructor(
    private readonly processor: MasterDashboardHistoricalBackfillProcessorService,
    private readonly leaderGuard: SchedulerLeaderGuardService,
  ) {}

  /** Bounded catch-up — 05:30 UTC (after daily aggregation / retention). */
  @Cron('30 5 * * *')
  async runBackfill(): Promise<void> {
    if (!this.processor.shouldRunBackfillJobs()) return;
    if (!this.leaderGuard.shouldRun('master_dashboard_historical_backfill')) return;
    try {
      await this.processor.runBoundedDailyBackfill();
    } catch (err) {
      this.logger.error(
        'master dashboard historical backfill failed',
        err instanceof Error ? err.stack : String(err),
      );
    }
  }
}