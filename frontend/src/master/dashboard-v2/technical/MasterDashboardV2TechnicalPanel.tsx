import { Activity } from 'lucide-react';
import { StatusChip } from '../../../components/patterns';
import { useLanguage } from '../../../i18n/LanguageContext';
import { MasterPageSection } from '../../shell';
import type { MasterDashboardTranslate } from '../../dashboard/dashboard.utils';
import {
  formatTechnicalObservedAt,
  technicalFreshnessLabel,
  technicalHealthStateLabel,
  technicalHealthStateTone,
  technicalHubStatusMessage,
  technicalSignalLabelKey,
} from './master-dashboard-v2-technical-presentation';
import type { MasterDashboardV2TechnicalSectionPayload } from './master-dashboard-v2-technical.types';
import { MasterDashboardV2HistoricalChartsSection } from '../historical/MasterDashboardV2HistoricalChartsSection';
import { useMasterDashboardV2TechnicalHub } from './useMasterDashboardV2TechnicalHub';

function SignalsTable({
  payload,
  t,
  locale,
}: {
  payload: MasterDashboardV2TechnicalSectionPayload;
  t: MasterDashboardTranslate;
  locale: ReturnType<typeof useLanguage>['locale'];
}) {
  const rows = [...payload.signals].sort((a, b) => a.rowId - b.rowId);

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[32rem] text-left text-sm" data-testid="master-dashboard-v2-technical-signals-table">
        <thead>
          <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
            <th scope="col" className="px-2 py-2 font-medium">
              {t('master.dashboard.v2.technical.column.signal')}
            </th>
            <th scope="col" className="px-2 py-2 font-medium">
              {t('master.dashboard.v2.technical.column.state')}
            </th>
            <th scope="col" className="px-2 py-2 font-medium">
              {t('master.dashboard.v2.technical.column.freshness')}
            </th>
            <th scope="col" className="px-2 py-2 font-medium">
              {t('master.dashboard.v2.technical.column.observedAt')}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((signal) => {
            const labelKey = technicalSignalLabelKey(signal.signalKey);
            const label = t(labelKey as Parameters<typeof t>[0]);
            return (
              <tr
                key={`${signal.rowId}:${signal.signalKey}`}
                className="border-b border-border/60"
                data-testid={`master-dashboard-v2-technical-signal-row-${signal.signalKey}`}
              >
                <td className="px-2 py-2 font-medium text-foreground">
                  {label !== labelKey ? label : signal.signalKey}
                  {!signal.configured ? (
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                      ({t('master.dashboard.v2.technical.notConfigured')})
                    </span>
                  ) : null}
                </td>
                <td className="px-2 py-2">
                  <StatusChip tone={technicalHealthStateTone(signal.state)}>
                    {technicalHealthStateLabel(signal.state, t)}
                  </StatusChip>
                </td>
                <td className="px-2 py-2 text-muted-foreground">{technicalFreshnessLabel(signal.freshness, t)}</td>
                <td className="px-2 py-2 text-muted-foreground tabular-nums">
                  {formatTechnicalObservedAt(signal.sourceObservedAt, locale, t)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function MasterDashboardV2TechnicalPanel({ enabled }: { enabled: boolean }) {
  const { t: translate, locale } = useLanguage();
  const t = translate as MasterDashboardTranslate;
  const { availability, payload, loading, error, reload } = useMasterDashboardV2TechnicalHub(enabled);
  const statusMessage = technicalHubStatusMessage(
    availability === 'MISSING' ? undefined : availability,
    t,
  );

  return (
    <div
      data-testid="master-dashboard-v2-hub-panel-technical"
      data-feux-screen-id="master.dashboard.v2.technical"
      role="tabpanel"
      id="master-dashboard-v2-hub-panel-technical"
      aria-labelledby="master-dashboard-v2-hub-tab-control-technical"
      className="min-w-0 space-y-4"
    >
      <MasterPageSection variant="card" className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
            <Activity className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            {t('master.dashboard.v2.technical.title')}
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
          <p className="text-sm text-muted-foreground" data-testid="master-dashboard-v2-technical-loading">
            {t('master.dashboard.v2.technical.loading')}
          </p>
        ) : null}
        {!loading && error ? (
          <p className="text-sm text-[color:var(--status-critical-ink)]" role="alert">
            {t('master.dashboard.v2.technical.loadFailed')}
          </p>
        ) : null}
        {!loading && !error && statusMessage ? (
          <p className="text-sm text-muted-foreground">{statusMessage}</p>
        ) : null}
        {!loading && !error && availability === 'READY' && payload ? (
          <SignalsTable payload={payload} t={t} locale={locale} />
        ) : null}
      </MasterPageSection>
      <MasterDashboardV2HistoricalChartsSection enabled={enabled} />
    </div>
  );
}