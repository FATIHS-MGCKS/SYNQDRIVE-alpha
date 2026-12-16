import Ajv2020 from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SINGLETON_GLOBAL_SCHEDULER_NAMES } from '@shared/scheduler-leader/scheduler-leader.registry';
import { reduceHistoricalFactsToAggregateV1 } from '../../synq/master-dashboard/historical/master-dashboard-historical-aggregation.compute';
import {
  dailyBucketForInstant,
  previousDailyBucket,
  previousMonthlyBucket,
} from '../../synq/master-dashboard/historical/master-dashboard-historical-bucketing';
import { MASTER_DASHBOARD_DEFAULT_REPORTING_TIME_ZONE } from '../../synq/master-dashboard/historical/master-dashboard-historical.config';
import { MasterDashboardHistoricalAggregationProcessorService } from './master-dashboard-historical/master-dashboard-historical-aggregation.processor.service';

const repoRoot = join(process.cwd(), '..');

function readJson(relativeFromRepoRoot: string): unknown {
  return JSON.parse(readFileSync(join(repoRoot, relativeFromRepoRoot), 'utf8')) as unknown;
}

describe('Master Dashboard P7-PR2 historical aggregation', () => {
  it('P7-MISS-01: empty fact window yields INSUFFICIENT_DATA (no zero fabrication)', () => {
    const value = reduceHistoricalFactsToAggregateV1([]);
    expect(value.availability).toBe('INSUFFICIENT_DATA');
    expect(value.factCount).toBe(0);
    expect(value.metrics).toBeUndefined();
  });

  it('P7-AGG-01: reducer is replay-idempotent for the same facts', () => {
    const facts = [
      { valueJson: { waiting: 3 } },
      { valueJson: { waiting: 2, delayed: 0 } },
    ];
    const first = reduceHistoricalFactsToAggregateV1(facts);
    const second = reduceHistoricalFactsToAggregateV1(facts);
    expect(first).toEqual(second);
    expect(first.availability).toBe('COMPLETE');
    expect(first.metrics?.waiting).toEqual({ sum: 5, count: 2 });
  });

  it('computes Europe/Berlin daily bucket boundaries in UTC', () => {
    const instant = new Date('2026-12-16T10:00:00.000Z');
    const bounds = dailyBucketForInstant(instant, MASTER_DASHBOARD_DEFAULT_REPORTING_TIME_ZONE);
    expect(bounds.bucketStartUtc.toISOString()).toBe('2026-12-15T23:00:00.000Z');
    expect(bounds.bucketEndUtc.getTime()).toBeGreaterThan(bounds.bucketStartUtc.getTime());
  });

  it('previousDailyBucket targets the prior reporting calendar day', () => {
    const ref = new Date('2026-12-17T04:00:00.000Z');
    const prev = previousDailyBucket(ref, MASTER_DASHBOARD_DEFAULT_REPORTING_TIME_ZONE);
    expect(prev.bucketStartUtc.toISOString()).toBe('2026-12-15T23:00:00.000Z');
  });

  it('previousMonthlyBucket targets the prior reporting calendar month', () => {
    const ref = new Date('2026-12-05T04:00:00.000Z');
    const prev = previousMonthlyBucket(ref, MASTER_DASHBOARD_DEFAULT_REPORTING_TIME_ZONE);
    expect(prev.bucketStartUtc.toISOString()).toBe('2026-10-31T23:00:00.000Z');
  });

  it('aggregation jobs stay off unless contract enabled and agg kill-switch clear', () => {
    const svc = new MasterDashboardHistoricalAggregationProcessorService({} as never);
    expect(svc.shouldRunAggregationJobs({})).toBe(false);
    expect(
      svc.shouldRunAggregationJobs({
        MASTER_DASHBOARD_HISTORICAL_CONTRACT_V1_ENABLED: '1',
      }),
    ).toBe(true);
    expect(
      svc.shouldRunAggregationJobs({
        MASTER_DASHBOARD_HISTORICAL_CONTRACT_V1_ENABLED: '1',
        MASTER_DASHBOARD_HISTORICAL_AGG_DISABLED: '1',
      }),
    ).toBe(false);
  });

  it('registers master_dashboard_historical_agg scheduler for leader guard', () => {
    expect(SINGLETON_GLOBAL_SCHEDULER_NAMES).toContain('master_dashboard_historical_agg');
  });

  it('historical-aggregate-value.v1 contract fixture validates (P7-AGG-01)', () => {
    const schema = readJson(
      'architecture/platform-admin/contracts/master-dashboard-v2/historical/historical-aggregate-value.v1.schema.json',
    );
    const fixture = readJson(
      'architecture/platform-admin/contracts/master-dashboard-v2/fixtures/historical-aggregate-value.v1.json',
    );
    const ajv = new Ajv2020({ allErrors: true, strict: false });
    addFormats(ajv);
    const validate = ajv.compile(schema as object);
    expect(validate(fixture)).toBe(true);
  });
});