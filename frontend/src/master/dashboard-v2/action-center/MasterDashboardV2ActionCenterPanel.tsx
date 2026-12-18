import { AlertCircle, ArrowRight, Layers } from 'lucide-react';
import { MetricCard, StatusChip } from '../../../components/patterns';
import type { StatusTone } from '../../../components/patterns';
import { useLanguage } from '../../../i18n/LanguageContext';
import { MasterPageSection } from '../../shell';
import type { MasterDashboardTranslate } from '../../dashboard/dashboard.utils';
import type { MasterView } from '../../navigation/master-nav.types';
import {
  actionCenterSectionStatusMessage,
  actionCenterTechnicalPeakLabel,
  formatActionCenterCount,
  navigateActionCenterDrilldown,
  translateActionCenterChannel,
  translateActionCenterSummary,
} from './master-dashboard-v2-action-center-presentation';
import type {
  MasterDashboardV2ActionCenterItem,
  MasterDashboardV2ActionCenterSectionPayload,
  MasterDashboardV2ActionCenterSectionAvailability,
  MasterDashboardV2ActionCenterSeverity,
} from './master-dashboard-v2-action-center.types';
import { useMasterDashboardV2ActionCenter } from './useMasterDashboardV2ActionCenter';

function severityTone(severity: MasterDashboardV2ActionCenterSeverity): StatusTone {
  if (severity === 'critical') return 'critical';
  if (severity === 'warning') return 'warning';
  return 'info';
}

function severityLabelKey(severity: MasterDashboardV2ActionCenterSeverity): Parameters<MasterDashboardTranslate>[0] {
  if (severity === 'critical') return 'master.dashboard.severity.critical';
  if (severity === 'warning') return 'master.dashboard.severity.warning';
  return 'master.dashboard.severity.info';
}

function ActionItemRow({
  item,
  t,
  onViewChange,
}: {
  item: MasterDashboardV2ActionCenterItem;
  t: MasterDashboardTranslate;
  onViewChange?: (view: MasterView) => void;
}) {
  const summary = translateActionCenterSummary(item.summary, t);
  const orgLine =
    item.organizationName != null
      ? `${item.organizationName}${item.affectedComponent ? ` · ${item.affectedComponent}` : ''}`
      : item.affectedComponent ?? null;

  return (
    <li
      className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-border bg-card/60 px-3 py-2"
      data-testid={`master-dashboard-v2-action-center-item-${item.sourceId}`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip tone={severityTone(item.severity)}>{t(severityLabelKey(item.severity))}</StatusChip>
          <span className="text-xs text-muted-foreground">
            {translateActionCenterChannel(item.channel, t)}
          </span>
        </div>
        <p className="mt-1 text-sm font-medium text-foreground">{summary}</p>
        {orgLine ? <p className="text-xs text-muted-foreground">{orgLine}</p> : null}
      </div>
      {item.drilldownView && onViewChange ? (
        <button
          type="button"
          className="sq-btn-secondary inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs"
          onClick={() => navigateActionCenterDrilldown(item, onViewChange)}
          data-testid={`master-dashboard-v2-action-center-drilldown-${item.sourceId}`}
        >
          {t('master.dashboard.v2.actionCenter.drilldown')}
          <ArrowRight className="h-3 w-3" aria-hidden />
        </button>
      ) : null}
    </li>
  );
}

function ActionCenterReadyBody({
  payload,
  t,
  locale,
  onViewChange,
}: {
  payload: MasterDashboardV2ActionCenterSectionPayload;
  t: MasterDashboardTranslate;
  locale: ReturnType<typeof useLanguage>['locale'];
  onViewChange?: (view: MasterView) => void;
}) {
  const { summary, items, truncated, listComplete } = payload;

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <div data-testid="master-dashboard-v2-action-center-metric-total">
          <MetricCard
            label={t('master.dashboard.v2.actionCenter.metric.total')}
            value={formatActionCenterCount(summary.totalCount, locale, t)}
            icon={<Layers className="h-4 w-4" aria-hidden />}
            valueSize="compact"
          />
        </div>
        <div data-testid="master-dashboard-v2-action-center-metric-critical">
          <MetricCard
            label={t('master.dashboard.v2.actionCenter.metric.critical')}
            value={formatActionCenterCount(summary.criticalCount, locale, t)}
            icon={<AlertCircle className="h-4 w-4" aria-hidden />}
            valueSize="compact"
          />
        </div>
        <div data-testid="master-dashboard-v2-action-center-metric-warning">
          <MetricCard
            label={t('master.dashboard.v2.actionCenter.metric.warning')}
            value={formatActionCenterCount(summary.warningCount, locale, t)}
            icon={<AlertCircle className="h-4 w-4" aria-hidden />}
            valueSize="compact"
          />
        </div>
      </div>
      <p
        className="mt-3 text-xs text-muted-foreground"
        data-testid="master-dashboard-v2-action-center-technical-peak"
      >
        {t('master.dashboard.v2.actionCenter.peak.title')}:{' '}
        {actionCenterTechnicalPeakLabel(summary.technicalAttentionPeak, t)}
      </p>
      <div className="mt-4">
        <h3 className="text-sm font-semibold text-foreground">
          {t('master.dashboard.v2.actionCenter.list.title')}
        </h3>
        {truncated && !listComplete ? (
          <p
            className="mt-1 text-xs text-muted-foreground"
            data-testid="master-dashboard-v2-action-center-truncated"
          >
            {t('master.dashboard.v2.actionCenter.list.truncated')}
          </p>
        ) : null}
        {items.length === 0 ? (
          <p
            className="mt-2 text-sm text-muted-foreground"
            data-testid="master-dashboard-v2-action-center-list-empty"
          >
            {t('master.dashboard.v2.actionCenter.list.empty')}
          </p>
        ) : (
          <ul className="mt-3 space-y-2" data-testid="master-dashboard-v2-action-center-list">
            {items.map((item) => (
              <ActionItemRow key={item.sourceId} item={item} t={t} onViewChange={onViewChange} />
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

export interface MasterDashboardV2ActionCenterPanelProps {
  enabled: boolean;
  onViewChange?: (view: MasterView) => void;
}

export function MasterDashboardV2ActionCenterPanel({
  enabled,
  onViewChange,
}: MasterDashboardV2ActionCenterPanelProps) {
  const { t: translate, locale } = useLanguage();
  const t = translate as MasterDashboardTranslate;
  const { availability, payload, loading, error, reload } = useMasterDashboardV2ActionCenter(enabled);

  const statusMessage = actionCenterSectionStatusMessage(
    availability === 'MISSING' ? undefined : (availability as MasterDashboardV2ActionCenterSectionAvailability),
    t,
  );

  return (
    <div
      className="mb-4 min-w-0"
      data-testid="master-dashboard-v2-action-center"
      data-feux-screen-id="master.dashboard.v2.actions"
    >
      <MasterPageSection variant="card" className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-foreground">
            {t('master.dashboard.v2.actionCenter.title')}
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
          <p className="text-sm text-muted-foreground" data-testid="master-dashboard-v2-action-center-loading">
            {t('master.dashboard.v2.actionCenter.loading')}
          </p>
        ) : null}
        {!loading && error ? (
          <p className="text-sm text-[color:var(--status-critical-ink)]" role="alert">
            {t('master.dashboard.v2.actionCenter.loadFailed')}
          </p>
        ) : null}
        {!loading && !error && statusMessage ? (
          <p className="text-sm text-muted-foreground">{statusMessage}</p>
        ) : null}
        {!loading && !error && availability === 'READY' && payload ? (
          <ActionCenterReadyBody payload={payload} t={t} locale={locale} onViewChange={onViewChange} />
        ) : null}
      </MasterPageSection>
    </div>
  );
}