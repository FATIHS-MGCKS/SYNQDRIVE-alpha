import { AlertTriangle, Building2 } from 'lucide-react';
import { MetricCard, StatusChip } from '../../../components/patterns';
import type { StatusTone } from '../../../components/patterns';
import { useLanguage } from '../../../i18n/LanguageContext';
import { MasterPageSection } from '../../shell';
import type { MasterDashboardTranslate } from '../../dashboard/dashboard.utils';
import {
  executiveSectionStatusMessage,
  formatExecutiveActiveOrganizationsValue,
  formatExecutiveAttentionCount,
  translateExecutiveAttentionReason,
} from './master-dashboard-v2-executive-presentation';
import type {
  MasterDashboardV2ExecutiveOrgAttentionItem,
  MasterDashboardV2ExecutiveSectionPayload,
  MasterDashboardV2SectionAvailability,
} from './master-dashboard-v2-executive.types';
import { useMasterDashboardV2Executive } from './useMasterDashboardV2Executive';

function severityTone(severity: MasterDashboardV2ExecutiveOrgAttentionItem['severity']): StatusTone {
  return severity === 'critical' ? 'critical' : 'warning';
}

function AttentionList({
  items,
  t,
}: {
  items: MasterDashboardV2ExecutiveOrgAttentionItem[];
  t: MasterDashboardTranslate;
}) {
  if (items.length === 0) {
    return (
      <p className="text-sm text-muted-foreground" data-testid="master-dashboard-v2-executive-attention-empty">
        {t('master.dashboard.v2.executive.attention.empty')}
      </p>
    );
  }
  return (
    <ul className="mt-3 space-y-2" data-testid="master-dashboard-v2-executive-attention-list">
      {items.map((item) => (
        <li
          key={item.organizationId}
          className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-border bg-card/60 px-3 py-2"
          data-testid={`master-dashboard-v2-executive-attention-item-${item.organizationId}`}
        >
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-foreground">{item.organizationName}</p>
            <p className="text-xs text-muted-foreground">
              {item.reasons
                .map((reason) => translateExecutiveAttentionReason(reason, t))
                .join(' · ')}
            </p>
          </div>
          <StatusChip tone={severityTone(item.severity)}>
            {t(
              item.severity === 'critical'
                ? 'master.dashboard.v2.executive.severity.critical'
                : 'master.dashboard.v2.executive.severity.warning',
            )}
          </StatusChip>
        </li>
      ))}
    </ul>
  );
}

function ExecutiveReadyBody({
  payload,
  t,
  locale,
}: {
  payload: MasterDashboardV2ExecutiveSectionPayload;
  t: MasterDashboardTranslate;
  locale: ReturnType<typeof useLanguage>['locale'];
}) {
  const { kpis } = payload;
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <div data-testid="master-dashboard-v2-executive-metric-active-orgs">
          <MetricCard
            label={t('master.dashboard.v2.executive.metric.activeOrganizations')}
            value={formatExecutiveActiveOrganizationsValue(kpis.activeOrganizations, locale, t)}
            icon={<Building2 className="h-4 w-4" aria-hidden />}
            valueSize="compact"
          />
        </div>
        <div data-testid="master-dashboard-v2-executive-metric-attention-count">
          <MetricCard
            label={t('master.dashboard.v2.executive.metric.orgsNeedingAttention')}
            value={formatExecutiveAttentionCount(kpis.orgsNeedingAttention, locale, t)}
            icon={<AlertTriangle className="h-4 w-4" aria-hidden />}
            valueSize="compact"
          />
        </div>
      </div>
      <div className="mt-4">
        <h3 className="text-sm font-semibold text-foreground">
          {t('master.dashboard.v2.executive.attention.title')}
        </h3>
        <AttentionList items={kpis.orgsNeedingAttention.items} t={t} />
      </div>
    </>
  );
}

function ExecutivePanelHeader({
  t,
  onRetry,
  loading,
  error,
}: {
  t: MasterDashboardTranslate;
  onRetry: () => void;
  loading: boolean;
  error: boolean;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-base font-semibold text-foreground">
        {t('master.dashboard.v2.executive.title')}
      </h2>
      {error ? (
        <button
          type="button"
          className="sq-btn-secondary rounded-lg px-2 py-1 text-xs"
          onClick={() => void onRetry()}
          disabled={loading}
        >
          {t('master.dashboard.refresh')}
        </button>
      ) : null}
    </div>
  );
}

export function MasterDashboardV2ExecutivePanel({ enabled }: { enabled: boolean }) {
  const { t: translate, locale } = useLanguage();
  const t = translate as MasterDashboardTranslate;
  const { availability, payload, loading, error, reload } = useMasterDashboardV2Executive(enabled);

  const statusMessage = executiveSectionStatusMessage(
    availability === 'MISSING' ? undefined : (availability as MasterDashboardV2SectionAvailability),
    t,
  );

  return (
    <div
      className="mb-4 min-w-0"
      data-testid="master-dashboard-v2-executive-kpi"
      data-feux-screen-id="master.dashboard.v2.overview"
    >
      <MasterPageSection variant="card" className="min-w-0">
        <ExecutivePanelHeader t={t} onRetry={reload} loading={loading} error={error} />
        {loading ? (
          <p className="text-sm text-muted-foreground" data-testid="master-dashboard-v2-executive-loading">
            {t('master.dashboard.v2.executive.loading')}
          </p>
        ) : null}
        {!loading && error ? (
          <p className="text-sm text-[color:var(--status-critical-ink)]" role="alert">
            {t('master.dashboard.v2.executive.loadFailed')}
          </p>
        ) : null}
        {!loading && !error && statusMessage ? (
          <p className="text-sm text-muted-foreground">{statusMessage}</p>
        ) : null}
        {!loading && !error && availability === 'READY' && payload ? (
          <ExecutiveReadyBody payload={payload} t={t} locale={locale} />
        ) : null}
      </MasterPageSection>
    </div>
  );
}