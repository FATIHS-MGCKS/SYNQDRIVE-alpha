import { Injectable, Logger } from '@nestjs/common';
import {
  isMasterDashboardHistoricalAggregationDisabled,
  isMasterDashboardHistoricalContractV1Enabled,
  MASTER_DASHBOARD_DEFAULT_REPORTING_TIME_ZONE,
} from '../../../synq/master-dashboard/historical/master-dashboard-historical.config';
import { reduceHistoricalFactsToAggregateV1 } from '../../../synq/master-dashboard/historical/master-dashboard-historical-aggregation.compute';
import {
  dailyBucketForInstant,
  monthlyBucketForInstant,
  type MasterDashboardHistoricalBucketBounds,
  type MasterDashboardHistoricalBucketGrain,
  previousDailyBucket,
  previousMonthlyBucket,
} from '../../../synq/master-dashboard/historical/master-dashboard-historical-bucketing';
import { MasterDashboardHistoricalAggregationRepository } from './master-dashboard-historical-aggregation.repository';

const DAILY_JOB_KEY = 'master_dashboard_historical_agg_daily_v1';
const MONTHLY_JOB_KEY = 'master_dashboard_historical_agg_monthly_v1';

@Injectable()
export class MasterDashboardHistoricalAggregationProcessorService {
  private readonly logger = new Logger(MasterDashboardHistoricalAggregationProcessorService.name);

  constructor(private readonly repo: MasterDashboardHistoricalAggregationRepository) {}

  shouldRunAggregationJobs(env: NodeJS.ProcessEnv = process.env): boolean {
    return (
      isMasterDashboardHistoricalContractV1Enabled(env) &&
      !isMasterDashboardHistoricalAggregationDisabled(env)
    );
  }

  async runDailyJob(reference: Date = new Date()): Promise<void> {
    if (!this.shouldRunAggregationJobs()) return;
    const bounds = previousDailyBucket(reference, MASTER_DASHBOARD_DEFAULT_REPORTING_TIME_ZONE);
    await this.aggregateBucket('DAILY', bounds, DAILY_JOB_KEY);
  }

  async runMonthlyJob(reference: Date = new Date()): Promise<void> {
    if (!this.shouldRunAggregationJobs()) return;
    const bounds = previousMonthlyBucket(reference, MASTER_DASHBOARD_DEFAULT_REPORTING_TIME_ZONE);
    await this.aggregateBucket('MONTHLY', bounds, MONTHLY_JOB_KEY);
  }

  /** Test hook: aggregate an explicit bucket window. */
  async aggregateBucketForBounds(
    grain: MasterDashboardHistoricalBucketGrain,
    bounds: MasterDashboardHistoricalBucketBounds,
    jobKey: string,
  ): Promise<number> {
    return this.aggregateBucket(grain, bounds, jobKey);
  }

  private async aggregateBucket(
    grain: MasterDashboardHistoricalBucketGrain,
    bounds: MasterDashboardHistoricalBucketBounds,
    jobKey: string,
  ): Promise<number> {
    const series = await this.repo.listDistinctSeriesInBucket({
      bucketStartUtc: bounds.bucketStartUtc,
      bucketEndUtc: bounds.bucketEndUtc,
    });

    let upserts = 0;
    for (const row of series) {
      const facts = await this.repo.listFactsInBucket({
        organizationId: row.organizationId,
        factType: row.factType,
        subjectId: row.subjectId,
        bucketStartUtc: bounds.bucketStartUtc,
        bucketEndUtc: bounds.bucketEndUtc,
      });
      const value = reduceHistoricalFactsToAggregateV1(facts);
      await this.repo.upsertAggregate({
        organizationId: row.organizationId,
        factType: row.factType,
        subjectId: row.subjectId,
        bucketGrain: grain,
        bucketStartUtc: bounds.bucketStartUtc,
        bucketEndUtc: bounds.bucketEndUtc,
        reportingTimeZone: row.reportingTimeZone || bounds.reportingTimeZone,
        factCount: value.factCount,
        value,
      });
      upserts += 1;
    }

    await this.repo.touchCheckpoint(jobKey, bounds.bucketStartUtc);
    this.logger.log(
      `historical ${grain} aggregation bucket=${bounds.bucketStartUtc.toISOString()} series=${upserts}`,
    );
    return upserts;
  }
}

export const masterDashboardHistoricalAggregationJobKeys = {
  daily: DAILY_JOB_KEY,
  monthly: MONTHLY_JOB_KEY,
} as const;