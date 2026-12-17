import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { SchedulerLeaderGuardService } from '@shared/scheduler-leader/scheduler-leader-guard.service';
import { MasterDashboardHistoricalRetentionProcessorService } from './master-dashboard-historical-retention.processor.service';

@Injectable()
export class MasterDashboardHistoricalRetentionSchedulerService {
  private readonly logger = new Logger(MasterDashboardHistoricalRetentionSchedulerService.name);

  constructor(
    private readonly processor: MasterDashboardHistoricalRetentionProcessorService,
    private readonly leaderGuard: SchedulerLeaderGuardService,
  ) {}

  /** Daily retention sweep — 05:24 UTC (after aggregation crons). */
  @Cron('24 5 * * *')
  async runRetention(): Promise<void> {
    if (!this.leaderGuard.shouldRun('master_dashboard_historical_retention')) return;
    try {
      await this.processor.runScheduledRetention();
    } catch (err) {
      this.logger.error(
        'master dashboard historical retention failed',
        err instanceof Error ? err.stack : String(err),
      );
    }
  }
}