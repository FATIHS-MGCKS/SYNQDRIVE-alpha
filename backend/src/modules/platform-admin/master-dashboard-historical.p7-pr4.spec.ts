import { SINGLETON_GLOBAL_SCHEDULER_NAMES } from '@shared/scheduler-leader/scheduler-leader.registry';
import {
  MASTER_DASHBOARD_HISTORICAL_BACKFILL_MAX_DAYS_PER_RUN,
  MASTER_DASHBOARD_HISTORICAL_BACKFILL_MAX_FACT_ROWS_PER_RUN,
} from '../../synq/master-dashboard/historical/master-dashboard-historical-backfill.policy';
import {
  dailyBucketForInstant,
  nextDailyBucketAfter,
} from '../../synq/master-dashboard/historical/master-dashboard-historical-bucketing';
import {
  MASTER_DASHBOARD_DEFAULT_REPORTING_TIME_ZONE,
  shouldRunMasterDashboardHistoricalBackfillJobs,
} from '../../synq/master-dashboard/historical/master-dashboard-historical.config';
import { MasterDashboardHistoricalAggregationProcessorService } from './master-dashboard-historical/master-dashboard-historical-aggregation.processor.service';
import { MasterDashboardHistoricalBackfillProcessorService } from './master-dashboard-historical/master-dashboard-historical-backfill.processor.service';
import { MasterDashboardHistoricalBackfillSchedulerService } from './master-dashboard-historical/master-dashboard-historical-backfill.scheduler.service';

describe('Master Dashboard P7-PR4 bounded historical backfill', () => {
  it('OD-MD-P7-BACKFILL policy caps match Owner decision', () => {
    expect(MASTER_DASHBOARD_HISTORICAL_BACKFILL_MAX_DAYS_PER_RUN).toBe(31);
    expect(MASTER_DASHBOARD_HISTORICAL_BACKFILL_MAX_FACT_ROWS_PER_RUN).toBe(500_000);
  });

  it('backfill stays off unless contract + explicit enable and agg kill-switch clear', () => {
    expect(shouldRunMasterDashboardHistoricalBackfillJobs({})).toBe(false);
    expect(
      shouldRunMasterDashboardHistoricalBackfillJobs({
        MASTER_DASHBOARD_HISTORICAL_CONTRACT_V1_ENABLED: '1',
        MASTER_DASHBOARD_HISTORICAL_BACKFILL_ENABLED: '1',
      }),
    ).toBe(true);
    expect(
      shouldRunMasterDashboardHistoricalBackfillJobs({
        MASTER_DASHBOARD_HISTORICAL_CONTRACT_V1_ENABLED: '1',
        MASTER_DASHBOARD_HISTORICAL_BACKFILL_ENABLED: '1',
        MASTER_DASHBOARD_HISTORICAL_AGG_DISABLED: '1',
      }),
    ).toBe(false);
  });

  it('P7-MIG-04: kill switch prevents backfill processor work', async () => {
    const svc = new MasterDashboardHistoricalBackfillProcessorService({} as never, {} as never);
    const report = await svc.runBoundedDailyBackfill();
    expect(report.outcome).toBe('DISABLED');
  });

  it('P7-MIG-04: scheduler poll respects kill switch before leader guard', async () => {
    const processor = {
      shouldRunBackfillJobs: jest.fn().mockReturnValue(false),
      runBoundedDailyBackfill: jest.fn(),
    };
    const leaderGuard = { shouldRun: jest.fn() };
    const scheduler = new MasterDashboardHistoricalBackfillSchedulerService(
      processor as never,
      leaderGuard as never,
    );
    await scheduler.runBackfill();
    expect(processor.runBoundedDailyBackfill).not.toHaveBeenCalled();
    expect(leaderGuard.shouldRun).not.toHaveBeenCalled();
  });

  it('P7-MIG-03: aborts before bucket when row cap would be exceeded', async () => {
    const agg = new MasterDashboardHistoricalAggregationProcessorService({} as never);
    const aggregateSpy = jest.spyOn(agg, 'aggregateBucketForBounds').mockResolvedValue(0);
    const repo = {
      getCheckpointLastBucketStart: jest.fn().mockResolvedValue(null),
      earliestFactObservedAtUtc: jest.fn().mockResolvedValue(new Date('2026-12-16T12:00:00.000Z')),
      countFactsInObservedWindow: jest
        .fn()
        .mockResolvedValue(MASTER_DASHBOARD_HISTORICAL_BACKFILL_MAX_FACT_ROWS_PER_RUN + 1),
    };
    const svc = new MasterDashboardHistoricalBackfillProcessorService(agg, repo as never);
    const prevEnv = process.env;
    process.env = {
      ...prevEnv,
      MASTER_DASHBOARD_HISTORICAL_CONTRACT_V1_ENABLED: '1',
      MASTER_DASHBOARD_HISTORICAL_BACKFILL_ENABLED: '1',
    };
    const reference = new Date('2026-12-17T12:00:00.000Z');
    const report = await svc.runBoundedDailyBackfill(reference);
    process.env = prevEnv;
    expect(report.outcome).toBe('ROW_CAP_ABORT');
    expect(report.bucketsProcessed).toBe(0);
    expect(aggregateSpy).not.toHaveBeenCalled();
    aggregateSpy.mockRestore();
  });

  it('nextDailyBucketAfter advances one reporting day', () => {
    const first = dailyBucketForInstant(
      new Date('2026-12-10T12:00:00.000Z'),
      MASTER_DASHBOARD_DEFAULT_REPORTING_TIME_ZONE,
    );
    const second = nextDailyBucketAfter(first.bucketStartUtc, MASTER_DASHBOARD_DEFAULT_REPORTING_TIME_ZONE);
    expect(second.bucketStartUtc.getTime()).toBeGreaterThan(first.bucketStartUtc.getTime());
  });

  it('registers master_dashboard_historical_backfill scheduler for leader guard', () => {
    expect(SINGLETON_GLOBAL_SCHEDULER_NAMES).toContain('master_dashboard_historical_backfill');
  });
});