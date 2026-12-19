import { useCallback, useEffect, useState } from 'react';
import { api } from '../../../lib/api';
import { useLanguage } from '../../../i18n/LanguageContext';
import type { MasterDashboardTranslate } from '../../dashboard/dashboard.utils';
import { MASTER_DASHBOARD_V2_HISTORICAL_CHART_DEFINITIONS } from './master-dashboard-v2-historical-charts.config';
import { mapHistoricalSeriesToChartPoints } from './master-dashboard-v2-historical-presentation';
import type { MasterDashboardV2HistoricalChartSeriesState } from './master-dashboard-v2-historical.types';

function defaultChartStates(): MasterDashboardV2HistoricalChartSeriesState[] {
  return MASTER_DASHBOARD_V2_HISTORICAL_CHART_DEFINITIONS.map((def) => ({
    chartId: def.id,
    loading: true,
    error: false,
    availability: 'MISSING',
    points: [],
  }));
}

function trendWindowForDays(days: number): { from: string; to: string } {
  const to = new Date();
  const from = new Date(to.getTime());
  from.setUTCDate(from.getUTCDate() - days);
  return { from: from.toISOString(), to: to.toISOString() };
}

export interface UseMasterDashboardV2HistoricalChartsResult {
  organizationResolved: boolean;
  organizationMissing: boolean;
  charts: MasterDashboardV2HistoricalChartSeriesState[];
  loading: boolean;
  error: boolean;
  reload: () => Promise<void>;
}

export function useMasterDashboardV2HistoricalCharts(
  enabled: boolean,
  translate: MasterDashboardTranslate,
): UseMasterDashboardV2HistoricalChartsResult {
  const { locale } = useLanguage();
  const [charts, setCharts] = useState<MasterDashboardV2HistoricalChartSeriesState[]>(defaultChartStates);
  const [organizationResolved, setOrganizationResolved] = useState(false);
  const [organizationMissing, setOrganizationMissing] = useState(false);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState(false);

  const reload = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    setError(false);
    setOrganizationResolved(false);
    setOrganizationMissing(false);
    setCharts(defaultChartStates());

    try {
      const orgList = await api.organizations.list({ page: 1, limit: 1 });
      const organizationId = orgList?.data?.[0]?.id as string | undefined;
      if (!organizationId) {
        setOrganizationMissing(true);
        setOrganizationResolved(true);
        setCharts(
          MASTER_DASHBOARD_V2_HISTORICAL_CHART_DEFINITIONS.map((def) => ({
            chartId: def.id,
            loading: false,
            error: false,
            availability: 'INSUFFICIENT_DATA',
            points: [],
          })),
        );
        return;
      }

      setOrganizationResolved(true);

      const results = await Promise.all(
        MASTER_DASHBOARD_V2_HISTORICAL_CHART_DEFINITIONS.map(async (def) => {
          const window = trendWindowForDays(def.windowDays);
          try {
            const series = await api.admin.dashboardReadModelV2HistoricalTrend({
              organizationId,
              factType: def.factType,
              subjectId: def.subjectId,
              bucketGrain: def.bucketGrain,
              from: window.from,
              to: window.to,
            });
            const points = mapHistoricalSeriesToChartPoints(series, def.metricKey, def.valueMode, locale, translate);
            return {
              chartId: def.id,
              loading: false,
              error: false,
              availability: series?.availability ?? 'MISSING',
              points,
            } satisfies MasterDashboardV2HistoricalChartSeriesState;
          } catch {
            return {
              chartId: def.id,
              loading: false,
              error: true,
              availability: 'MISSING',
              points: [],
            } satisfies MasterDashboardV2HistoricalChartSeriesState;
          }
        }),
      );

      setCharts(results);
      if (results.some((r) => r.error)) {
        setError(true);
      }
    } catch {
      setError(true);
      setCharts(
        MASTER_DASHBOARD_V2_HISTORICAL_CHART_DEFINITIONS.map((def) => ({
          chartId: def.id,
          loading: false,
          error: true,
          availability: 'MISSING',
          points: [],
        })),
      );
    } finally {
      setLoading(false);
    }
  }, [enabled, locale, translate]);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    void reload();
  }, [enabled, reload]);

  return { organizationResolved, organizationMissing, charts, loading, error, reload };
}