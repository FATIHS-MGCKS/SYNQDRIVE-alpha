import type { MasterDashboardV2HistoricalBucketGrain } from './master-dashboard-v2-historical.types';

export type MasterDashboardV2HistoricalChartValueMode = 'sum' | 'average';

export interface MasterDashboardV2HistoricalChartDefinition {
  id: string;
  titleKey: string;
  factType: string;
  subjectId: string;
  bucketGrain: MasterDashboardV2HistoricalBucketGrain;
  metricKey: string;
  valueMode: MasterDashboardV2HistoricalChartValueMode;
  windowDays: number;
}

/** Static catalog — server is authoritative; UI never fabricates points. */
export const MASTER_DASHBOARD_V2_HISTORICAL_CHART_DEFINITIONS: MasterDashboardV2HistoricalChartDefinition[] = [
  {
    id: 'fleet-vehicle-count-daily',
    titleKey: 'master.dashboard.v2.historical.chart.fleetVehicleCount',
    factType: 'fleet.vehicle_count',
    subjectId: 'org-scope',
    bucketGrain: 'DAILY',
    metricKey: 'vehicleCount',
    valueMode: 'sum',
    windowDays: 30,
  },
];