/** Client mirror of P7 historical-series v1.0.0 (trend read API). */

export const MASTER_DASHBOARD_V2_HISTORICAL_SERIES_CONTRACT_VERSION = '1.0.0' as const;

export type MasterDashboardV2HistoricalSeriesAvailability =
  | 'COMPLETE'
  | 'INSUFFICIENT_DATA'
  | 'CONTRACT_DISABLED';

export type MasterDashboardV2HistoricalBucketGrain = 'DAILY' | 'MONTHLY';

export interface MasterDashboardV2HistoricalAggregateMetricRollup {
  sum: number;
  count: number;
}

export interface MasterDashboardV2HistoricalAggregateValueV1 {
  contractVersion: '1.0.0';
  availability: 'COMPLETE' | 'INSUFFICIENT_DATA';
  factCount: number;
  metrics?: Record<string, MasterDashboardV2HistoricalAggregateMetricRollup>;
}

export interface MasterDashboardV2HistoricalTrendPointV1 {
  bucketStartUtc: string;
  bucketEndUtc: string;
  factCount: number;
  value: MasterDashboardV2HistoricalAggregateValueV1;
}

export interface MasterDashboardV2HistoricalSeriesV1 {
  contractVersion: typeof MASTER_DASHBOARD_V2_HISTORICAL_SERIES_CONTRACT_VERSION;
  availability: MasterDashboardV2HistoricalSeriesAvailability;
  series: {
    organizationId: string;
    factType: string;
    subjectId: string;
    bucketGrain: MasterDashboardV2HistoricalBucketGrain;
    reportingTimeZone: string;
    window: { start: string; end: string };
  };
  points: MasterDashboardV2HistoricalTrendPointV1[];
}

export interface MasterDashboardV2HistoricalChartPoint {
  bucketStartUtc: string;
  label: string;
  value: number | null;
}

export interface MasterDashboardV2HistoricalChartSeriesState {
  chartId: string;
  loading: boolean;
  error: boolean;
  availability: MasterDashboardV2HistoricalSeriesAvailability | 'MISSING';
  points: MasterDashboardV2HistoricalChartPoint[];
}