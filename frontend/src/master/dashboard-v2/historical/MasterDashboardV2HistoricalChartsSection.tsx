import { LineChart } from 'lucide-react';
import { useLanguage } from '../../../i18n/LanguageContext';
import { MasterPageSection } from '../../shell';
import type { MasterDashboardTranslate } from '../../dashboard/dashboard.utils';
import { MASTER_DASHBOARD_V2_HISTORICAL_CHART_DEFINITIONS } from './master-dashboard-v2-historical-charts.config';
import { historicalChartAvailabilityMessage } from './master-dashboard-v2-historical-presentation';
import { MasterDashboardV2HistoricalTrendChart } from './MasterDashboardV2HistoricalTrendChart';
import { useMasterDashboardV2HistoricalCharts } from './useMasterDashboardV2HistoricalCharts';

export function MasterDashboardV2HistoricalChartsSection({ enabled }: { enabled: boolean }) {
  const { t: translate } = useLanguage();
  const t = translate as MasterDashboardTranslate;
  const { charts, loading, error, organizationMissing, reload } = useMasterDashboardV2HistoricalCharts(enabled, t);

  return (
    <section aria-labelledby="master-dashboard-v2-historical-heading" className="min-w-0">
    <MasterPageSection variant="card" className="min-w-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2
          id="master-dashboard-v2-historical-heading"
          className="flex items-center gap-2 text-base font-semibold text-foreground"
        >
          <LineChart className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          {t('master.dashboard.v2.historical.title')}
        </h2>
        {error ? (
          <button
            type="button"
            className="sq-btn-secondary rounded-lg px-2 py-1 text-xs"
            onClick={() => void reload()}
            disabled={loading}
          >
            {t('master.dashboard.refresh')}
          </button>
        ) : null}
      </div>
      {loading ? (
        <p className="text-sm text-muted-foreground" data-testid="master-dashboard-v2-historical-loading">
          {t('master.dashboard.v2.historical.loading')}
        </p>
      ) : null}
      {!loading && organizationMissing ? (
        <p className="text-sm text-muted-foreground" data-testid="master-dashboard-v2-historical-no-org">
          {t('master.dashboard.v2.historical.status.noOrganization')}
        </p>
      ) : null}
      {!loading && error && !organizationMissing ? (
        <p className="text-sm text-[color:var(--status-critical-ink)]" role="alert">
          {t('master.dashboard.v2.historical.loadFailed')}
        </p>
      ) : null}
      {!loading
        ? MASTER_DASHBOARD_V2_HISTORICAL_CHART_DEFINITIONS.map((def) => {
            const state = charts.find((c) => c.chartId === def.id);
            if (!state) return null;
            const status = historicalChartAvailabilityMessage(state.availability, t);
            const hasPlotted = state.points.some((p) => p.value != null);
            return (
              <div key={def.id} className="mt-4 first:mt-0" data-testid={`master-dashboard-v2-historical-chart-wrap-${def.id}`}>
                <h3 className="mb-2 text-sm font-semibold text-foreground">{t(def.titleKey as Parameters<typeof t>[0])}</h3>
                {status && !hasPlotted && !state.error ? (
                  <p className="text-sm text-muted-foreground">{status}</p>
                ) : null}
                {!state.error && (hasPlotted || state.availability === 'COMPLETE') ? (
                  <MasterDashboardV2HistoricalTrendChart
                    points={state.points}
                    testId={`master-dashboard-v2-historical-chart-${def.id}`}
                    valueLabel={t('master.dashboard.v2.historical.axis.value')}
                  />
                ) : null}
              </div>
            );
          })
        : null}
    </MasterPageSection>
    </section>
  );
}