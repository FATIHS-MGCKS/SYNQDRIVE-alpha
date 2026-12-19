import type { MasterDashboardV2HistoricalSeriesV1 } from './master-dashboard-v2-historical.types';

export const MASTER_DASHBOARD_V2_HISTORICAL_FIXTURE_ORG_ID = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';

export function masterDashboardV2HistoricalFleetVehicleSeriesFixture(): MasterDashboardV2HistoricalSeriesV1 {
  return {
    contractVersion: '1.0.0',
    availability: 'COMPLETE',
    series: {
      organizationId: MASTER_DASHBOARD_V2_HISTORICAL_FIXTURE_ORG_ID,
      factType: 'fleet.vehicle_count',
      subjectId: 'org-scope',
      bucketGrain: 'DAILY',
      reportingTimeZone: 'Europe/Berlin',
      window: {
        start: '2026-11-19T00:00:00.000Z',
        end: '2026-12-19T00:00:00.000Z',
      },
    },
    points: [
      {
        bucketStartUtc: '2026-12-14T23:00:00.000Z',
        bucketEndUtc: '2026-12-15T22:59:59.999Z',
        factCount: 8,
        value: {
          contractVersion: '1.0.0',
          availability: 'COMPLETE',
          factCount: 8,
          metrics: { vehicleCount: { sum: 40, count: 8 } },
        },
      },
      {
        bucketStartUtc: '2026-12-15T23:00:00.000Z',
        bucketEndUtc: '2026-12-16T22:59:59.999Z',
        factCount: 12,
        value: {
          contractVersion: '1.0.0',
          availability: 'COMPLETE',
          factCount: 12,
          metrics: { vehicleCount: { sum: 48, count: 12 } },
        },
      },
    ],
  };
}