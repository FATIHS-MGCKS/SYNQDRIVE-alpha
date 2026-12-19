import { describe, expect, it } from 'vitest';
import { masterDashboardV2HistoricalFleetVehicleSeriesFixture } from './master-dashboard-v2-historical.fixture';
import {
  extractHistoricalMetricValue,
  mapHistoricalSeriesToChartPoints,
} from './master-dashboard-v2-historical-presentation';

describe('master-dashboard-v2-historical P8-PR6', () => {
  it('extracts vehicleCount sum from trend points', () => {
    const series = masterDashboardV2HistoricalFleetVehicleSeriesFixture();
    const point = series.points[1];
    expect(extractHistoricalMetricValue(point, 'vehicleCount', 'sum')).toBe(48);
  });

  it('maps series to chart points without fabricating values', () => {
    const series = masterDashboardV2HistoricalFleetVehicleSeriesFixture();
    const t = (key: string) => (key.includes('unavailable') ? '—' : key);
    const points = mapHistoricalSeriesToChartPoints(series, 'vehicleCount', 'sum', 'en', t);
    expect(points).toHaveLength(2);
    expect(points[1]?.value).toBe(48);
    expect(points[1]?.label).toBeTruthy();
  });
});