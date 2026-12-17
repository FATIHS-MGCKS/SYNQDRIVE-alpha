import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { SchedulerLeaderGuardService } from '@shared/scheduler-leader/scheduler-leader-guard.service';
import { MasterDashboardHistoricalAggregationProcessorService } from './master-dashboard-historical-aggregation.processor.service';

@Injectable()
export class MasterDashboardHistoricalAggregationSchedulerService {
  private readonly logger = new Logger(MasterDashboardHistoricalAggregationSchedulerService.name);

  constructor(
    private readonly processor: MasterDashboardHistoricalAggregationProcessorService,
    private readonly leaderGuard: SchedulerLeaderGuardService,
  ) {}

  /** Previous reporting day — 05:12 UTC (after typical EU midnight boundary). */
  @Cron('12 5 * * *')
  async runDailyAggregation(): Promise<void> {
    if (!this.leaderGuard.shouldRun('master_dashboard_historical_agg')) return;
    await this.safeRun(() => this.processor.runDailyJob());
  }

  /** Previous reporting month — 05:18 UTC on 1st of month. */
  @Cron('18 5 1 * *')
  async runMonthlyAggregation(): Promise<void> {
    if (!this.leaderGuard.shouldRun('master_dashboard_historical_agg')) return;
    await this.safeRun(() => this.processor.runMonthlyJob());
  }

  private async safeRun(fn: () => Promise<void>): Promise<void> {
    try {
      await fn();
    } catch (err) {
      this.logger.error(
        'master dashboard historical aggregation failed',
        err instanceof Error ? err.stack : String(err),
      );
    }
  }
}