import type { SupportedLocale } from '../../../i18n/locales';
import type { MasterDashboardTranslate } from '../../dashboard/dashboard.utils';
import type { MasterDashboardV2HistoricalChartValueMode } from './master-dashboard-v2-historical-charts.config';
import type {
  MasterDashboardV2HistoricalChartPoint,
  MasterDashboardV2HistoricalSeriesAvailability,
  MasterDashboardV2HistoricalSeriesV1,
  MasterDashboardV2HistoricalTrendPointV1,
} from './master-dashboard-v2-historical.types';

export function extractHistoricalMetricValue(
  point: MasterDashboardV2HistoricalTrendPointV1,
  metricKey: string,
  valueMode: MasterDashboardV2HistoricalChartValueMode,
): number | null {
  const rollup = point.value.metrics?.[metricKey];
  if (!rollup || rollup.count <= 0) return null;
  const raw = valueMode === 'average' ? rollup.sum / rollup.count : rollup.sum;
  return Number.isFinite(raw) ? raw : null;
}

export function mapHistoricalSeriesToChartPoints(
  series: MasterDashboardV2HistoricalSeriesV1 | null,
  metricKey: string,
  valueMode: MasterDashboardV2HistoricalChartValueMode,
  locale: SupportedLocale,
  t: MasterDashboardTranslate,
): MasterDashboardV2HistoricalChartPoint[] {
  if (!series?.points?.length) return [];
  const formatter = new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    timeZone: series.series.reportingTimeZone,
  });
  return series.points.map((point) => {
    const start = new Date(point.bucketStartUtc);
    const label = Number.isNaN(start.getTime())
      ? t('master.dashboard.v2.historical.axis.unavailable')
      : formatter.format(start);
    return {
      bucketStartUtc: point.bucketStartUtc,
      label,
      value: extractHistoricalMetricValue(point, metricKey, valueMode),
    };
  });
}

export function historicalChartAvailabilityMessage(
  availability: MasterDashboardV2HistoricalSeriesAvailability | 'MISSING',
  t: MasterDashboardTranslate,
): string | null {
  switch (availability) {
    case 'CONTRACT_DISABLED':
      return t('master.dashboard.v2.historical.status.contractDisabled');
    case 'INSUFFICIENT_DATA':
      return t('master.dashboard.v2.historical.status.insufficientData');
    case 'MISSING':
      return t('master.dashboard.v2.historical.status.unavailable');
    default:
      return null;
  }
}