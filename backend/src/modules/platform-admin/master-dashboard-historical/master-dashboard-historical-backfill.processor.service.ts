import { Injectable, Logger } from '@nestjs/common';
import {
  MASTER_DASHBOARD_HISTORICAL_BACKFILL_JOB_KEY,
  MASTER_DASHBOARD_HISTORICAL_BACKFILL_MAX_DAYS_PER_RUN,
  MASTER_DASHBOARD_HISTORICAL_BACKFILL_MAX_FACT_ROWS_PER_RUN,
  type MasterDashboardHistoricalBackfillRunReport,
} from '../../../synq/master-dashboard/historical/master-dashboard-historical-backfill.policy';
import {
  dailyBucketForInstant,
  nextDailyBucketAfter,
  previousDailyBucket,
  type MasterDashboardHistoricalBucketBounds,
} from '../../../synq/master-dashboard/historical/master-dashboard-historical-bucketing';
import {
  MASTER_DASHBOARD_DEFAULT_REPORTING_TIME_ZONE,
  shouldRunMasterDashboardHistoricalBackfillJobs,
} from '../../../synq/master-dashboard/historical/master-dashboard-historical.config';
import { operationalRetentionCutoffUtc } from '../../../synq/master-dashboard/historical/master-dashboard-historical-retention.policy';
import { MasterDashboardHistoricalAggregationProcessorService } from './master-dashboard-historical-aggregation.processor.service';
import { MasterDashboardHistoricalAggregationRepository } from './master-dashboard-historical-aggregation.repository';

@Injectable()
export class MasterDashboardHistoricalBackfillProcessorService {
  private readonly logger = new Logger(MasterDashboardHistoricalBackfillProcessorService.name);

  constructor(
    private readonly aggregationProcessor: MasterDashboardHistoricalAggregationProcessorService,
    private readonly repo: MasterDashboardHistoricalAggregationRepository,
  ) {}

  shouldRunBackfillJobs(env: NodeJS.ProcessEnv = process.env): boolean {
    return shouldRunMasterDashboardHistoricalBackfillJobs(env);
  }

  async runBoundedDailyBackfill(reference: Date = new Date()): Promise<MasterDashboardHistoricalBackfillRunReport> {
    if (!this.shouldRunBackfillJobs()) {
      return { outcome: 'DISABLED', bucketsProcessed: 0, factRowsProcessed: 0, lastBucketStartUtc: null };
    }

    const tz = MASTER_DASHBOARD_DEFAULT_REPORTING_TIME_ZONE;
    const targetBounds = previousDailyBucket(reference, tz);
    let cursorBounds = await this.resolveBackfillStartBucket(reference, tz);

    if (cursorBounds.bucketStartUtc.getTime() > targetBounds.bucketStartUtc.getTime()) {
      return { outcome: 'CAUGHT_UP', bucketsProcessed: 0, factRowsProcessed: 0, lastBucketStartUtc: null };
    }

    let bucketsProcessed = 0;
    let factRowsProcessed = 0;
    let lastBucketStartUtc: Date | null = null;

    while (
      cursorBounds.bucketStartUtc.getTime() <= targetBounds.bucketStartUtc.getTime() &&
      bucketsProcessed < MASTER_DASHBOARD_HISTORICAL_BACKFILL_MAX_DAYS_PER_RUN
    ) {
      const factCount = await this.repo.countFactsInObservedWindow({
        bucketStartUtc: cursorBounds.bucketStartUtc,
        bucketEndUtc: cursorBounds.bucketEndUtc,
      });

      if (factRowsProcessed + factCount > MASTER_DASHBOARD_HISTORICAL_BACKFILL_MAX_FACT_ROWS_PER_RUN) {
        const report: MasterDashboardHistoricalBackfillRunReport = {
          outcome: 'ROW_CAP_ABORT',
          bucketsProcessed,
          factRowsProcessed,
          lastBucketStartUtc,
        };
        this.logger.warn(
          `historical backfill row cap abort rows=${factRowsProcessed} pendingBucketFacts=${factCount}`,
        );
        return report;
      }

      await this.aggregationProcessor.aggregateBucketForBounds(
        'DAILY',
        cursorBounds,
        MASTER_DASHBOARD_HISTORICAL_BACKFILL_JOB_KEY,
      );

      factRowsProcessed += factCount;
      bucketsProcessed += 1;
      lastBucketStartUtc = cursorBounds.bucketStartUtc;

      if (cursorBounds.bucketStartUtc.getTime() === targetBounds.bucketStartUtc.getTime()) {
        break;
      }
      cursorBounds = nextDailyBucketAfter(cursorBounds.bucketStartUtc, tz);
    }

    const hitDayCap =
      bucketsProcessed >= MASTER_DASHBOARD_HISTORICAL_BACKFILL_MAX_DAYS_PER_RUN &&
      cursorBounds.bucketStartUtc.getTime() < targetBounds.bucketStartUtc.getTime();

    const outcome = hitDayCap ? 'DAY_WINDOW_CAP' : 'COMPLETED';
    this.logger.log(
      `historical backfill ${outcome} buckets=${bucketsProcessed} factRows=${factRowsProcessed}`,
    );

    return { outcome, bucketsProcessed, factRowsProcessed, lastBucketStartUtc };
  }

  private async resolveBackfillStartBucket(
    reference: Date,
    reportingTimeZone: string,
  ): Promise<MasterDashboardHistoricalBucketBounds> {
    const checkpoint = await this.repo.getCheckpointLastBucketStart(
      MASTER_DASHBOARD_HISTORICAL_BACKFILL_JOB_KEY,
    );
    if (checkpoint) {
      return nextDailyBucketAfter(checkpoint, reportingTimeZone);
    }

    const earliestFact = await this.repo.earliestFactObservedAtUtc();
    if (!earliestFact) {
      return previousDailyBucket(reference, reportingTimeZone);
    }

    const retentionFloor = operationalRetentionCutoffUtc(reference);
    const startInstant =
      earliestFact.getTime() > retentionFloor.getTime() ? earliestFact : retentionFloor;
    return dailyBucketForInstant(startInstant, reportingTimeZone);
  }
}