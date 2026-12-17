import { BadRequestException, Injectable } from '@nestjs/common';
import type { MasterDashboardHistoricalAggregateValueV1 } from '../../../synq/master-dashboard/historical/master-dashboard-historical-aggregation.compute';
import type { MasterDashboardHistoricalBucketGrain } from '../../../synq/master-dashboard/historical/master-dashboard-historical-bucketing';
import { isMasterDashboardHistoricalContractV1Enabled } from '../../../synq/master-dashboard/historical/master-dashboard-historical.config';
import {
  MASTER_DASHBOARD_HISTORICAL_SERIES_CONTRACT_VERSION,
  MASTER_DASHBOARD_HISTORICAL_TREND_MAX_POINTS,
  clampTrendWindow,
} from '../../../synq/master-dashboard/historical/master-dashboard-historical-trend.policy';
import { MasterDashboardHistoricalTrendRepository } from './master-dashboard-historical-trend.repository';

export type MasterDashboardHistoricalTrendPointV1 = {
  bucketStartUtc: string;
  bucketEndUtc: string;
  factCount: number;
  value: MasterDashboardHistoricalAggregateValueV1;
};

export type MasterDashboardHistoricalSeriesV1 = {
  contractVersion: typeof MASTER_DASHBOARD_HISTORICAL_SERIES_CONTRACT_VERSION;
  availability: 'COMPLETE' | 'INSUFFICIENT_DATA' | 'CONTRACT_DISABLED';
  series: {
    organizationId: string;
    factType: string;
    subjectId: string;
    bucketGrain: MasterDashboardHistoricalBucketGrain;
    reportingTimeZone: string;
    window: { start: string; end: string };
  };
  points: MasterDashboardHistoricalTrendPointV1[];
};

@Injectable()
export class MasterDashboardHistoricalTrendService {
  constructor(private readonly repo: MasterDashboardHistoricalTrendRepository) {}

  async getTrendSeries(params: {
    organizationId: string;
    factType: string;
    subjectId: string;
    bucketGrain: MasterDashboardHistoricalBucketGrain;
    from: Date;
    to: Date;
    env?: NodeJS.ProcessEnv;
  }): Promise<MasterDashboardHistoricalSeriesV1> {
    const env = params.env ?? process.env;
    if (!isMasterDashboardHistoricalContractV1Enabled(env)) {
      return {
        contractVersion: MASTER_DASHBOARD_HISTORICAL_SERIES_CONTRACT_VERSION,
        availability: 'CONTRACT_DISABLED',
        series: {
          organizationId: params.organizationId,
          factType: params.factType,
          subjectId: params.subjectId,
          bucketGrain: params.bucketGrain,
          reportingTimeZone: 'Europe/Berlin',
          window: {
            start: params.from.toISOString(),
            end: params.to.toISOString(),
          },
        },
        points: [],
      };
    }

    const window = clampTrendWindow({ from: params.from, to: params.to });
    if (window.to.getTime() < window.from.getTime()) {
      throw new BadRequestException('Invalid trend window: to must be >= from');
    }

    const rows = await this.repo.listAggregateSeries({
      organizationId: params.organizationId,
      factType: params.factType,
      subjectId: params.subjectId,
      bucketGrain: params.bucketGrain,
      bucketStartUtcFrom: window.from,
      bucketStartUtcTo: window.to,
      limit: MASTER_DASHBOARD_HISTORICAL_TREND_MAX_POINTS,
    });

    const points: MasterDashboardHistoricalTrendPointV1[] = rows.map((row) => ({
      bucketStartUtc: row.bucketStartUtc.toISOString(),
      bucketEndUtc: row.bucketEndUtc.toISOString(),
      factCount: row.factCount,
      value: row.valueJson as MasterDashboardHistoricalAggregateValueV1,
    }));

    const reportingTimeZone = rows[0]?.reportingTimeZone ?? 'Europe/Berlin';
    const hasComplete = points.some((p) => p.value.availability === 'COMPLETE');

    return {
      contractVersion: MASTER_DASHBOARD_HISTORICAL_SERIES_CONTRACT_VERSION,
      availability: points.length === 0 ? 'INSUFFICIENT_DATA' : hasComplete ? 'COMPLETE' : 'INSUFFICIENT_DATA',
      series: {
        organizationId: params.organizationId,
        factType: params.factType,
        subjectId: params.subjectId,
        bucketGrain: params.bucketGrain,
        reportingTimeZone,
        window: {
          start: window.from.toISOString(),
          end: window.to.toISOString(),
        },
      },
      points,
    };
  }
}