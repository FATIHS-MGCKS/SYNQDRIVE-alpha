import { existsSync, readFileSync } from 'node:fs';
import { join } from 'path';
import {
  MASTER_DASHBOARD_HISTORICAL_SERIES_CONTRACT_VERSION,
  MASTER_DASHBOARD_HISTORICAL_TREND_MAX_POINTS,
  clampTrendWindow,
} from '../../synq/master-dashboard/historical/master-dashboard-historical-trend.policy';
import { MasterDashboardHistoricalTrendService } from './master-dashboard-historical/master-dashboard-historical-trend.service';

const repoRoot = join(process.cwd(), '..');

describe('Master Dashboard P7-PR5 trend APIs', () => {
  it('exposes trend policy caps aligned with series contract', () => {
    expect(MASTER_DASHBOARD_HISTORICAL_TREND_MAX_POINTS).toBe(400);
    expect(MASTER_DASHBOARD_HISTORICAL_SERIES_CONTRACT_VERSION).toBe('1.0.0');
  });

  it('clamps trend window to operational retention lookback', () => {
    const reference = new Date('2026-12-17T12:00:00.000Z');
    const from = new Date('2020-01-01T00:00:00.000Z');
    const to = new Date('2026-12-17T12:00:00.000Z');
    const clamped = clampTrendWindow({ from, to, reference });
    expect(clamped.from.getTime()).toBeGreaterThan(from.getTime());
    expect(clamped.to.getTime()).toBe(to.getTime());
  });

  it('returns CONTRACT_DISABLED series when historical contract flag is off', async () => {
    const repo = { listAggregateSeries: jest.fn() };
    const svc = new MasterDashboardHistoricalTrendService(repo as never);
    const env = { ...process.env };
    delete env.MASTER_DASHBOARD_HISTORICAL_CONTRACT_V1_ENABLED;
    const result = await svc.getTrendSeries({
      organizationId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      factType: 'fleet.vehicle_count',
      subjectId: 'org-scope',
      bucketGrain: 'DAILY',
      from: new Date('2026-12-01T00:00:00.000Z'),
      to: new Date('2026-12-16T00:00:00.000Z'),
      env,
    });
    expect(result.availability).toBe('CONTRACT_DISABLED');
    expect(result.points).toEqual([]);
    expect(repo.listAggregateSeries).not.toHaveBeenCalled();
  });

  it('maps aggregate rows to ascending trend points', async () => {
    const repo = {
      listAggregateSeries: jest.fn().mockResolvedValue([
        {
          bucketStartUtc: new Date('2026-12-15T23:00:00.000Z'),
          bucketEndUtc: new Date('2026-12-16T22:59:59.999Z'),
          reportingTimeZone: 'Europe/Berlin',
          factCount: 3,
          valueJson: {
            contractVersion: '1.0.0',
            availability: 'COMPLETE',
            factCount: 3,
          },
        },
      ]),
    };
    const svc = new MasterDashboardHistoricalTrendService(repo as never);
    const result = await svc.getTrendSeries({
      organizationId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      factType: 'fleet.vehicle_count',
      subjectId: 'org-scope',
      bucketGrain: 'DAILY',
      from: new Date('2026-12-01T00:00:00.000Z'),
      to: new Date('2026-12-17T00:00:00.000Z'),
      env: { MASTER_DASHBOARD_HISTORICAL_CONTRACT_V1_ENABLED: '1' },
    });
    expect(result.availability).toBe('COMPLETE');
    expect(result.points).toHaveLength(1);
    expect(result.series.reportingTimeZone).toBe('Europe/Berlin');
    expect(repo.listAggregateSeries).toHaveBeenCalledWith(
      expect.objectContaining({ limit: MASTER_DASHBOARD_HISTORICAL_TREND_MAX_POINTS }),
    );
  });

  it('trend index migration is present for Prisma deploy', () => {
    const migrationDir = join(
      repoRoot,
      'backend/prisma/migrations/20261217150000_master_dashboard_historical_p7_pr5_trend_index',
    );
    expect(existsSync(join(migrationDir, 'migration.sql'))).toBe(true);
    const sql = readFileSync(join(migrationDir, 'migration.sql'), 'utf8');
    expect(sql).toContain('platform_dashboard_historical_aggregate_trend_series_idx');
  });
});