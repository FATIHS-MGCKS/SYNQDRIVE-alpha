import {
  Activity,
  ArrowUpRight,
  Building2,
  ChevronDown,
  ChevronRight,
  CreditCard,
  RefreshCw,
  Server,
  Shield,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  DataCard,
  EmptyState,
  MetricCard,
  SectionHeader,
  StatusChip,
} from '../../components/patterns';
import type { StatusTone } from '../../components/patterns';
import {
  MasterPageHeader,
  MasterPageSection,
  MasterStaleDataHint,
  MasterLoadingState,
  MasterErrorState,
} from '../shell';
import { resolveModuleErrorI18nKey } from '../dashboard/module-error-presentation';
import {
  dashboardDomainKey,
  formatDurationSinceLocalized,
  formatObservationTimeForLocale,
  formatRelativeSinceLocalized,
  overallStatusTone,
  translateDashboardAttentionReason,
  translateDashboardFreshness,
  type MasterDashboardTranslate,
} from '../dashboard/dashboard.utils';
import {
  dashboardDomainStatusAriaLabel,
  dashboardPlatformGroupAriaLabel,
  translateDashboardDomainLevel,
  translateDashboardOverallStatus,
  translateDashboardReadinessCheckName,
  translateDashboardReadinessCheckStatus,
  translateDashboardResilienceComponentStatus,
  translateDashboardResilienceSource,
  translateDashboardSeverity,
  translateDashboardTokenHealth,
  readinessCheckStatusTone,
} from '../dashboard/master-dashboard-status-presentation';
import {
  formatDashboardInteger,
  formatDashboardMrrMagnitude,
  formatDashboardPercentWholeUnits,
} from '../dashboard/master-dashboard-format';
import type { SupportedLocale } from '../../i18n/locales';
import { applyMasterDrilldownUrl } from '../navigation/master-drilldown';
import type { MasterView } from '../navigation/master-nav.types';
import {
  backupOverallPresentation,
  billingMetricValue,
  externalServicesTone,
  getQueueMonitoringState,
  incidentsObservationTimestamp,
  readinessPresentation,
  sumObservedQueueMetrics,
} from '../dashboard/master-dashboard-presentation';
import { useMasterDashboardOperational } from '../dashboard/useMasterDashboardOperational';
import type {
  DashboardDomainStatusDto,
  DashboardDomainStatusLevel,
  DashboardIncidentDto,
  DashboardSupportSnapshotDto,
  MasterDashboardOperationalDto,
} from '../dashboard/types';

interface MasterDashboardViewProps {
  onViewChange?: (view: MasterView, settingsTab?: string) => void;
}

function navigate(
  onViewChange: MasterDashboardViewProps['onViewChange'],
  view: string,
  params?: Record<string, string>,
) {
  if (!onViewChange) return;
  const resolvedView = applyMasterDrilldownUrl(view, params);
  onViewChange(resolvedView);
}

function formatDashboardCount(
  value: number | null | undefined,
  locale: SupportedLocale,
  t: MasterDashboardTranslate,
): string {
  return formatDashboardInteger(value, locale, t('master.dashboard.billing.metric.unavailable'));
}

/** STS12 — shape + text status (not color-only dots or tone chips). */
function DomainOperationalStatusBadge({
  level,
  t,
}: {
  level: DashboardDomainStatusLevel;
  t: MasterDashboardTranslate;
}) {
  const label = translateDashboardDomainLevel(level, t);
  const glyph =
    level === 'ok' ? '✓' : level === 'warning' ? '!' : level === 'critical' ? '×' : '?';
  return (
    <span
      className="inline-flex shrink-0 items-center gap-0.5 rounded border border-border bg-muted/50 px-1 py-0 text-[9px] font-bold leading-none text-foreground"
      title={label}
    >
      <span aria-hidden className="min-w-[0.75rem] text-center">
        {glyph}
      </span>
      <span>{label}</span>
    </span>
  );
}

function StatusHero({
  data,
  effectiveOverallStatus,
  showLastKnownCritical,
  retainedCriticalSignals,
  isStale,
  isManualRefreshing,
  isBackgroundRefreshing,
  onRefresh,
  onNavigate,
  t,
  locale,
}: {
  data: MasterDashboardOperationalDto;
  effectiveOverallStatus: MasterDashboardOperationalDto['overallStatus'];
  showLastKnownCritical: boolean;
  retainedCriticalSignals: Array<{
    presentationKey?: string;
    summary: string;
    affectedComponent: string;
    sourceObservedAt: string;
    uncertain: boolean;
  }>;
  locale: import('../../i18n/locales').SupportedLocale;
  isStale: boolean;
  isManualRefreshing: boolean;
  isBackgroundRefreshing: boolean;
  onRefresh: () => void;
  onNavigate: (view: string, params?: Record<string, string>) => void;
  t: MasterDashboardTranslate;
}) {
  const { incidentSummary, domainStatus } = data;
  const overallStatus = effectiveOverallStatus;
  const hasProblems = incidentSummary.count > 0;

  return (
    <section
      aria-labelledby="dashboard-status-hero"
      className={`rounded-lg border bg-muted/20 p-4 sm:p-5 ${
        overallStatus === 'critical'
          ? 'border-[color:var(--status-critical)]/40'
          : overallStatus === 'warning'
            ? 'border-[color:var(--status-watch)]/30'
            : 'border-border'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="dashboard-status-hero" className="sr-only">
              {t('master.dashboard.platformStatus.title')}
            </h2>
            <StatusChip tone={overallStatusTone(overallStatus)} dot>
              {t('master.dashboard.platformChip', {
                status: translateDashboardOverallStatus(overallStatus, t),
              })}
            </StatusChip>
            <span className="text-xs text-muted-foreground">
              {t('master.dashboard.generatedAtLabel', {
                time:
                  formatObservationTimeForLocale(data.generatedAt, locale) ||
                  t('master.dashboard.relative.unavailable'),
              })}
            </span>
            {isBackgroundRefreshing && !isManualRefreshing ? (
              <span
                className="text-xs text-muted-foreground/80"
                aria-hidden="true"
                data-testid="dashboard-background-refresh-indicator"
              >
                {t('master.dashboard.refresh.backgroundIndicator')}
              </span>
            ) : null}
            {isStale && (
              <MasterStaleDataHint
                label={t('master.dashboard.staleHint')}
                refreshLabel={t('master.dashboard.refresh')}
                onRefresh={onRefresh}
              />
            )}
          </div>

          {hasProblems ? (
            <p className="text-sm text-foreground">
              <span className="font-semibold">
                {t('master.dashboard.incidents.activeProblems', {
                  count: formatDashboardCount(incidentSummary.count, locale, t),
                })}
              </span>
              {incidentSummary.highestSeverity && (
                <>
                  {' '}
                  ·{' '}
                  {t('master.dashboard.incidents.highestSeverity', {
                    severity: translateDashboardSeverity(incidentSummary.highestSeverity, t),
                  })}
                </>
              )}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              {t('master.dashboard.incidents.noneOperational')}
            </p>
          )}

          {showLastKnownCritical
            ? retainedCriticalSignals.map((signal) => {
                const summaryText = signal.presentationKey
                  ? t(signal.presentationKey as Parameters<typeof t>[0])
                  : signal.summary;
                const timeLabel =
                  formatObservationTimeForLocale(signal.sourceObservedAt, locale) ||
                  t('master.dashboard.timeUnavailable');
                return (
                  <p
                    key={`${signal.affectedComponent}:${signal.sourceObservedAt}`}
                    className="text-sm text-[color:var(--status-critical-ink)]"
                  >
                    {t('master.dashboard.lastKnownCritical', {
                      component: signal.affectedComponent,
                      summary: summaryText,
                      time: timeLabel,
                    })}
                    {signal.uncertain ? (
                      <span className="text-muted-foreground">
                        {' '}
                        ({t('master.dashboard.retainedUncertain')})
                      </span>
                    ) : null}
                  </p>
                );
              })
            : null}

          {incidentSummary.affectedOrganizationCount > 0 && (
            <p className="text-xs text-muted-foreground">
              {t('master.dashboard.affectedOrgs', {
                count: formatDashboardCount(incidentSummary.affectedOrganizationCount, locale, t),
              })}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            if (isManualRefreshing) return;
            onRefresh();
          }}
          aria-disabled={isManualRefreshing}
          aria-busy={isManualRefreshing}
          className="sq-btn-secondary flex min-w-[11.5rem] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs aria-disabled:pointer-events-none aria-disabled:opacity-70"
          aria-label={
            isManualRefreshing
              ? t('master.dashboard.refresh.inProgress')
              : t('master.dashboard.refresh')
          }
          data-testid="dashboard-manual-refresh-button"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 shrink-0${
              isManualRefreshing ? ' animate-spin motion-reduce:animate-none' : ''
            }`}
            aria-hidden
          />
          <span className="truncate">
            {isManualRefreshing
              ? t('master.dashboard.refresh.inProgress')
              : t('master.dashboard.refresh')}
          </span>
        </button>
      </div>

      <div className="mt-4 flex flex-wrap gap-2" role="list" aria-label={t('master.dashboard.domainStatusAria')}>
        {(Object.keys(domainStatus) as Array<keyof DashboardDomainStatusDto>).map((key) => (
          <button
            key={String(key)}
            type="button"
            role="listitem"
            onClick={() => {
              if (key === 'billing') onNavigate('billing');
              else if (key === 'dimo') onNavigate('vehicles', { cvSection: 'overview' });
              else if (key === 'worker' || key === 'runtime') onNavigate('platform-ops', { platformOps: 'processing' });
              else if (key === 'support') onNavigate('support');
              else if (key === 'backup') onNavigate('platform-ops', { platformOps: 'resilience' });
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background/60 px-2.5 py-1.5 text-[11px] font-semibold hover:bg-muted/60"
            aria-label={dashboardDomainStatusAriaLabel(
              t(dashboardDomainKey(key) as Parameters<typeof t>[0]),
              domainStatus[key],
              t,
            )}
          >
            <DomainOperationalStatusBadge level={domainStatus[key]} t={t} />
            {t(dashboardDomainKey(key) as Parameters<typeof t>[0])}
          </button>
        ))}
      </div>
    </section>
  );
}

function IncidentList({
  incidents,
  observationAt,
  t,
  locale,
  onNavigate,
}: {
  incidents: DashboardIncidentDto[];
  observationAt: string;
  t: MasterDashboardTranslate;
  locale: SupportedLocale;
  onNavigate: (view: string, params?: Record<string, string>) => void;
}) {
  if (incidents.length === 0) {
    return (
      <MasterPageSection title={t('master.dashboard.incidents.sectionTitle')}>
        <p className="text-sm text-muted-foreground flex items-center gap-2">
          <Shield className="h-4 w-4 text-[color:var(--status-positive)]" aria-hidden />
          {t('master.dashboard.incidents.empty', {
            time: formatRelativeSinceLocalized(observationAt, t, locale),
          })}
        </p>
      </MasterPageSection>
    );
  }

  return (
    <MasterPageSection title={t('master.dashboard.incidents.sectionTitle')}>
      <ul className="space-y-2" aria-label={t('master.dashboard.incidents.listAria')}>
        {incidents.slice(0, 5).map((incident) => {
          const tone: StatusTone =
            incident.severity === 'critical' ? 'critical' : incident.severity === 'warning' ? 'warning' : 'info';
          return (
            <li
              key={incident.id}
              className={`flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl border bg-muted/20 p-3 ${
                incident.severity === 'critical' ? 'border-l-4 border-l-[color:var(--status-critical)]' : ''
              }`}
            >
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusChip
                    tone={tone}
                    title={t('master.dashboard.a11y.severityChip', {
                      severity: translateDashboardSeverity(incident.severity, t),
                    })}
                  >
                    {translateDashboardSeverity(incident.severity, t)}
                  </StatusChip>
                  <span className="text-xs font-medium text-muted-foreground">{incident.affectedComponent}</span>
                </div>
                <p className="text-sm font-semibold text-foreground">{incident.summary}</p>
                <p className="text-xs text-muted-foreground">
                  {t('master.dashboard.incidents.sinceImpact', {
                    duration: formatDurationSinceLocalized(incident.firstSeen, t, locale),
                    impact: incident.impact,
                  })}
                </p>
              </div>
              <button
                type="button"
                className="sq-btn-secondary shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold"
                onClick={() => onNavigate(incident.drilldownView, incident.drilldownParams)}
              >
                {t('master.dashboard.incidents.investigate')}
              </button>
            </li>
          );
        })}
      </ul>
      {incidents.length > 5 && (
        <button
          type="button"
          className="mt-2 text-xs font-semibold text-[color:var(--brand-ink)] hover:underline"
          onClick={() => onNavigate('platform-ops', { platformOps: 'incidents' })}
        >
          {t('master.dashboard.incidents.showAll', { count: formatDashboardCount(incidents.length, locale, t) })}
        </button>
      )}
    </MasterPageSection>
  );
}

function PlatformStatusCompact({
  data,
  t,
  locale,
  onNavigate,
}: {
  data: MasterDashboardOperationalDto;
  t: MasterDashboardTranslate;
  locale: SupportedLocale;
  onNavigate: (view: string, params?: Record<string, string>) => void;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const readiness = data.platformHealth?.readiness as
    | { status?: string; checks?: Record<string, { status: string }> }
    | undefined;
  const checks = readiness?.checks ?? {};
  const monitoring = data.platformHealth?.monitoring as { errorRatePercent?: number; unhealthyWorkers?: number } | undefined;
  const queueState = getQueueMonitoringState(data.platformHealth as Record<string, unknown> | null);
  const queueMetrics = sumObservedQueueMetrics(queueState.queues);
  const readinessUi = readinessPresentation(readiness);
  const externalTone = externalServicesTone(data);
  const backupUi = backupOverallPresentation(data.resilience);

  const groups = [
    {
      id: 'core',
      label: t('master.dashboard.group.core'),
      summary: t(`master.dashboard.readiness.${readinessUi.summaryKey}`),
      tone: readinessUi.tone,
      details: Object.entries(checks).map(([name, check]) => (
        <div key={name} className="flex justify-between py-1 text-xs">
          <span>{translateDashboardReadinessCheckName(name, t)}</span>
          <StatusChip tone={readinessCheckStatusTone(check.status)}>
            {translateDashboardReadinessCheckStatus(check.status, t)}
          </StatusChip>
        </div>
      )),
    },
    {
      id: 'processing',
      label: t('master.dashboard.group.processing'),
      summary:
        queueState.availability !== 'observed'
          ? t('master.dashboard.processing.unavailable')
          : (queueMetrics.queueCritical ?? 0) > 0
            ? t('master.dashboard.processing.criticalQueues', {
                count: formatDashboardCount(queueMetrics.queueCritical ?? 0, locale, t),
              })
            : t('master.dashboard.processing.failedJobs', {
                count: formatDashboardCount(queueMetrics.failedJobs ?? 0, locale, t),
              }),
      tone:
        queueState.availability !== 'observed'
          ? 'neutral'
          : (queueMetrics.queueCritical ?? 0) > 0 || (monitoring?.unhealthyWorkers ?? 0) > 0
            ? 'warning'
            : 'success',
      details: (
        <div className="space-y-1 text-xs text-muted-foreground">
          <p>
            {t('master.dashboard.processing.errorRatePolls', {
              percent:
                monitoring?.errorRatePercent == null
                  ? t('master.dashboard.billing.metric.unavailable')
                  : formatDashboardPercentWholeUnits(
                      monitoring.errorRatePercent,
                      locale,
                      t('master.dashboard.billing.metric.unavailable'),
                    ),
            })}
          </p>
          <p>
            {t('master.dashboard.processing.unhealthyWorkers', {
              count:
                monitoring?.unhealthyWorkers == null
                  ? t('master.dashboard.billing.metric.unavailable')
                  : formatDashboardCount(monitoring.unhealthyWorkers, locale, t),
            })}
          </p>
          <p>
            {t('master.dashboard.processing.failedJobsLabel', {
              count:
                queueMetrics.failedJobs == null
                  ? t('master.dashboard.billing.metric.unavailable')
                  : formatDashboardCount(queueMetrics.failedJobs, locale, t),
            })}
          </p>
        </div>
      ),
    },
    {
      id: 'external',
      label: t('master.dashboard.group.external'),
      summary:
        externalTone === 'neutral'
          ? t('master.dashboard.external.summary.unknown')
          : t('master.dashboard.external.summary.dynamic'),
      tone: externalTone,
      details: (
        <div className="space-y-1 text-xs text-muted-foreground">
          <p>
            {t('master.dashboard.external.dimoConnected', {
              connected:
                data.connectivity?.platform.dimoConnected == null
                  ? t('master.dashboard.billing.metric.unavailable')
                  : formatDashboardCount(data.connectivity.platform.dimoConnected, locale, t),
              total:
                data.connectivity?.platform.dimoTotal == null
                  ? t('master.dashboard.billing.metric.unavailable')
                  : formatDashboardCount(data.connectivity.platform.dimoTotal, locale, t),
            })}
          </p>
          <p>
            {t('master.dashboard.external.stripeWebhookErrors', {
              count: formatDashboardCount(
                billingMetricValue(data.billing, 'stripeSyncErrors'),
                locale,
                t,
              ),
            })}
          </p>
          <p>
            {t('master.dashboard.external.notificationDlq', {
              count: formatDashboardCount(
                billingMetricValue(data.billing, 'failedEmailDeliveries'),
                locale,
                t,
              ),
            })}
          </p>
        </div>
      ),
    },
    {
      id: 'resilience',
      label: t('master.dashboard.group.resilience'),
      summary: t(backupUi.labelKey as Parameters<MasterDashboardTranslate>[0]),
      tone: backupUi.tone,
      details: (
        <div className="space-y-1 text-xs text-muted-foreground">
          <p>
            {t('master.dashboard.resilience.postgres', {
              status: translateDashboardResilienceComponentStatus(data.resilience.postgres.status, t),
            })}
          </p>
          <p>
            {t('master.dashboard.resilience.offsite', {
              status: translateDashboardResilienceComponentStatus(data.resilience.offsite.status, t),
            })}
          </p>
          <p>
            {t('master.dashboard.resilience.source', {
              source: translateDashboardResilienceSource(data.resilience.source, t),
            })}
          </p>
        </div>
      ),
    },
  ] as const;

  return (
    <MasterPageSection
      title={t('master.dashboard.platformStatus.title')}
      actions={
        <button
          type="button"
          className="text-xs font-semibold text-[color:var(--brand-ink)] hover:underline"
          onClick={() => onNavigate('platform-ops', { platformOps: 'overview' })}
        >
          {t('master.dashboard.platformStatus.details')}{' '}
          <ArrowUpRight className="inline h-3 w-3" />
        </button>
      }
    >
      <DataCard bodyClassName="divide-y divide-border/50 p-0">
        {groups.map((group) => (
          <div key={group.id}>
            <button
              type="button"
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-muted/30"
              onClick={() => setExpanded(expanded === group.id ? null : group.id)}
              aria-expanded={expanded === group.id}
              aria-label={dashboardPlatformGroupAriaLabel(
                group.label,
                group.summary,
                expanded === group.id,
                t,
              )}
            >
              <span className="flex items-center gap-2 text-sm font-medium">
                {expanded === group.id ? (
                  <ChevronDown className="h-4 w-4" aria-hidden />
                ) : (
                  <ChevronRight className="h-4 w-4" aria-hidden />
                )}
                {group.label}
              </span>
              <StatusChip tone={group.tone as StatusTone}>{group.summary}</StatusChip>
            </button>
            {expanded === group.id && <div className="px-4 pb-3">{group.details}</div>}
          </div>
        ))}
      </DataCard>
      {data.moduleErrors.platformHealth && (
        <p className="mt-2 text-xs text-[color:var(--status-critical-ink)]" role="alert">
          {t('master.dashboard.platformStatus.partialUnavailable', {
            reason: t(resolveModuleErrorI18nKey(data.moduleErrors.platformHealth)),
          })}
          {data.moduleErrorDetails?.platformHealth?.correlationId ? (
            <span className="ml-1 text-muted-foreground">
              {t('master.dashboard.correlationRef', {
                id: data.moduleErrorDetails.platformHealth.correlationId,
              })}
            </span>
          ) : null}
        </p>
      )}
    </MasterPageSection>
  );
}

function OrgAttentionList({
  items,
  onNavigate,
  t,
}: {
  items: MasterDashboardOperationalDto['organizationsAttention'];
  onNavigate: (view: string, params?: Record<string, string>) => void;
  t: MasterDashboardTranslate;
}) {
  if (items.length === 0) return null;

  return (
    <MasterPageSection title={t('master.dashboard.orgsAttention.title')}>
      <ul className="space-y-2">
        {items.map((org: MasterDashboardOperationalDto['organizationsAttention'][number]) => (
          <li key={org.organizationId}>
            <button
              type="button"
              className="flex w-full items-start justify-between gap-3 rounded-xl border border-border bg-muted/20 p-3 text-left hover:bg-muted/40"
              onClick={() => onNavigate(org.drilldownView, org.drilldownParams)}
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{org.organizationName}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {org.reasons.map((code) => translateDashboardAttentionReason(code, t)).join(' · ')}
                </p>
              </div>
              <StatusChip tone={org.severity === 'critical' ? 'critical' : 'warning'}>
                {translateDashboardSeverity(org.severity, t)}
              </StatusChip>
            </button>
          </li>
        ))}
      </ul>
    </MasterPageSection>
  );
}

function DomainSummaries({
  data,
  t,
  locale,
  onNavigate,
}: {
  data: MasterDashboardOperationalDto;
  t: MasterDashboardTranslate;
  locale: SupportedLocale;
  onNavigate: (view: string, params?: Record<string, string>) => void;
}) {
  const billing = data.billing;
  const connectivity = data.connectivity;
  const queueState = getQueueMonitoringState(data.platformHealth as Record<string, unknown> | null);
  const queueMetrics = sumObservedQueueMetrics(queueState.queues);
  const failedJobs = queueMetrics.failedJobs;
  const waitingJobs = queueMetrics.waitingJobs;
  const backupUi = backupOverallPresentation(data.resilience);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      <DataCard
        title={t('master.dashboard.domain.billing')}
        description={t('master.dashboard.billing.canonicalSignals')}
        actions={
          <button type="button" className="text-xs text-[color:var(--brand-ink)] hover:underline" onClick={() => onNavigate('billing')}>
            {t('master.dashboard.action.open')}
          </button>
        }
      >
        {billing ? (
          <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
            <div><dt className="text-muted-foreground">{t('master.dashboard.billing.label.active')}</dt><dd className="font-semibold tabular-nums">{formatDashboardCount(billing.activeSubscriptions, locale, t)}</dd></div>
            <div><dt className="text-muted-foreground">{t('master.dashboard.billing.label.trial')}</dt><dd className="font-semibold tabular-nums">{formatDashboardCount(billing.trialingSubscriptions, locale, t)}</dd></div>
            <div><dt className="text-muted-foreground">{t('master.dashboard.billing.label.pastDue')}</dt><dd className={`font-semibold tabular-nums ${billing.pastDueSubscriptions > 0 ? 'text-[color:var(--status-watch)]' : ''}`}>{formatDashboardCount(billing.pastDueSubscriptions, locale, t)}</dd></div>
            <div>
              <dt className="text-muted-foreground">{t('master.dashboard.billing.label.reconciliation')}</dt>
              <dd
                className={`font-semibold tabular-nums ${
                  (billingMetricValue(billing, 'reconciliationDrifts') ?? 0) > 0
                    ? 'text-[color:var(--status-critical-ink)]'
                    : ''
                }`}
              >
                {formatDashboardCount(billingMetricValue(billing, 'reconciliationDrifts'), locale, t)}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t('master.dashboard.billing.label.webhooks')}</dt>
              <dd className="font-semibold tabular-nums">
                {formatDashboardCount(billingMetricValue(billing, 'stripeSyncErrors'), locale, t)}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t('master.dashboard.billing.label.failedPayments')}</dt>
              <dd className="font-semibold tabular-nums">
                {formatDashboardCount(billingMetricValue(billing, 'failedPayments'), locale, t)}
              </dd>
            </div>
          </dl>
        ) : (
          <p className="text-xs text-muted-foreground">{t('master.dashboard.billing.unavailable')}</p>
        )}
      </DataCard>

      <DataCard
        title={t('master.dashboard.connectivity.title')}
        description={t('master.dashboard.connectivity.description')}
        actions={
          <button type="button" className="text-xs text-[color:var(--brand-ink)] hover:underline" onClick={() => onNavigate('vehicles', { cvSection: 'overview' })}>
            {t('master.dashboard.action.open')}
          </button>
        }
      >
        {connectivity ? (
          <div className="space-y-2 text-xs">
            {connectivity.providerScope === 'DIMO_LINKED_ONLY' && (
              <p className="text-muted-foreground">{t('master.dashboard.connectivity.scopeNote')}</p>
            )}
            <p className="text-muted-foreground">
              {t('master.dashboard.connectivity.platformTokenPoll', {
                status: translateDashboardTokenHealth(connectivity.platform.tokenHealthStatus, t),
                percent:
                  connectivity.platform.pollErrorRatePercent == null
                    ? t('master.dashboard.billing.metric.unavailable')
                    : formatDashboardPercentWholeUnits(
                        connectivity.platform.pollErrorRatePercent,
                        locale,
                        t('master.dashboard.billing.metric.unavailable'),
                      ),
              })}
            </p>
            <p className="font-medium">
              {Object.entries(connectivity.freshness)
                .filter((entry): entry is [string, number] => typeof entry[1] === 'number' && entry[1] > 0)
                .map(([k, v]) =>
                  `${translateDashboardFreshness(k, t)} ${formatDashboardCount(v, locale, t)}`,
                )
                .join(' · ') || t('master.dashboard.connectivity.noneDimo')}
            </p>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">{t('master.dashboard.connectivity.unavailable')}</p>
        )}
      </DataCard>

      <DataCard
        title={t('master.dashboard.workerQueues.title')}
        description={t('master.dashboard.workerQueues.description')}
        actions={
          <button type="button" className="text-xs text-[color:var(--brand-ink)] hover:underline" onClick={() => onNavigate('platform-ops', { platformOps: 'processing', platformOpsTab: 'workers' })}>
            {t('master.dashboard.action.open')}
          </button>
        }
      >
        {queueState.availability !== 'observed' ? (
          <p className="text-sm text-muted-foreground">{t('master.dashboard.worker.unavailable')}</p>
        ) : (failedJobs ?? 0) > 0 || (waitingJobs ?? 0) > 100 ? (
          <p className="text-sm font-semibold text-[color:var(--status-critical-ink)]">
            {t('master.dashboard.worker.problems', {
              failed: formatDashboardCount(failedJobs ?? 0, locale, t),
              waiting: formatDashboardCount(waitingJobs ?? 0, locale, t),
            })}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">{t('master.dashboard.worker.ok')}</p>
        )}
      </DataCard>

      <DataCard title={t('master.dashboard.backupRecovery.title')} description={t('master.dashboard.backupRecovery.description')}>
        <div className="text-xs space-y-1">
          <p>
            {t('master.dashboard.backup.overallLabel')}{' '}
            <StatusChip tone={backupUi.tone}>
              {t(backupUi.labelKey as Parameters<MasterDashboardTranslate>[0])}
            </StatusChip>
          </p>
          <p className="text-muted-foreground">
            {t('master.dashboard.resilience.postgres', {
              status: translateDashboardResilienceComponentStatus(data.resilience.postgres.status, t),
            })}
          </p>
          {data.resilience.postgres.lastSuccessAt && (
            <p className="text-muted-foreground">
              {t('master.dashboard.backup.lastOk', {
                time: formatRelativeSinceLocalized(data.resilience.postgres.lastSuccessAt, t, locale),
              })}
            </p>
          )}
          {data.resilience.source === 'none' && (
            <p className="text-muted-foreground">{t('master.dashboard.backup.noObserver')}</p>
          )}
        </div>
      </DataCard>
    </div>
  );
}

function SupportSection({
  support,
  onNavigate,
  t,
  locale,
}: {
  support: NonNullable<MasterDashboardOperationalDto['support']>;
  onNavigate: (view: string, params?: Record<string, string>) => void;
  t: MasterDashboardTranslate;
  locale: SupportedLocale;
}) {
  return (
    <MasterPageSection
      title={t('master.dashboard.support.title')}
      actions={
        <button type="button" className="text-xs font-semibold text-[color:var(--brand-ink)]" onClick={() => onNavigate('support')}>
          {t('master.dashboard.support.openInbox')}
        </button>
      }
    >
      <p className="text-sm text-muted-foreground mb-3">
        {t('master.dashboard.support.openTickets', {
          count: formatDashboardCount(support.openTickets, locale, t),
        })}
        {support.criticalOpen > 0
          ? t('master.dashboard.support.criticalSuffix', {
              count: formatDashboardCount(support.criticalOpen, locale, t),
            })
          : ''}
      </p>
      <ul className="space-y-2">
        {support.newest.map((ticket: DashboardSupportSnapshotDto['newest'][number]) => (
          <li key={ticket.id}>
            <button
              type="button"
              className="w-full rounded-xl border border-border bg-muted/20 p-3 text-left hover:bg-muted/40"
              onClick={() => onNavigate('support')}
            >
              <p className="text-xs font-semibold">#{ticket.ticketNumber} {ticket.subject}</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                {formatRelativeSinceLocalized(ticket.lastActivityAt ?? ticket.createdAt, t, locale)}
              </p>
            </button>
          </li>
        ))}
      </ul>
    </MasterPageSection>
  );
}

function ActivitySection({
  activity,
  onNavigate,
  t,
  locale,
}: {
  activity: MasterDashboardOperationalDto['activity'];
  onNavigate: (view: string, params?: Record<string, string>) => void;
  t: MasterDashboardTranslate;
  locale: SupportedLocale;
}) {
  return (
    <MasterPageSection
      title={t('master.dashboard.activity.title')}
      actions={
        <button type="button" className="text-xs font-semibold text-[color:var(--brand-ink)]" onClick={() => onNavigate('security-access', { securityAccess: 'audit' })}>
          {t('master.dashboard.activity.showAll')}
        </button>
      }
    >
      {activity.length === 0 ? (
        <EmptyState compact title={t('master.dashboard.activity.empty')} />
      ) : (
        <ul className="space-y-2">
          {activity.map((item: MasterDashboardOperationalDto['activity'][number]) => (
            <li key={item.id}>
              <button
                type="button"
                className="w-full flex gap-3 rounded-xl border border-border bg-muted/20 p-3 text-left hover:bg-muted/40"
                onClick={() => item.drilldownView && onNavigate(item.drilldownView, item.drilldownParams)}
              >
                <Activity className="h-4 w-4 shrink-0 mt-0.5 text-muted-foreground" aria-hidden />
                <div className="min-w-0">
                  <p className="text-xs font-semibold leading-snug">{item.description}</p>
                  <p className="text-[10px] text-muted-foreground mt-1">
                    {formatRelativeSinceLocalized(item.createdAt, t, locale)}
                    {item.organizationName ? ` · ${item.organizationName}` : ''}
                  </p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </MasterPageSection>
  );
}

function BusinessContextSection({
  data,
  t,
  locale,
}: {
  data: MasterDashboardOperationalDto['businessContext'];
  t: MasterDashboardTranslate;
  locale: SupportedLocale;
}) {
  const [open, setOpen] = useState(false);
  if (!data) return null;

  return (
    <MasterPageSection>
      <button
        type="button"
        className="flex w-full items-center justify-between text-left"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        <SectionHeader title={t('master.dashboard.businessContext.title')} className="mb-0" />
        {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
      </button>
      {open && (
        <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <MetricCard label={t('master.dashboard.businessContext.activeOrgs')} value={formatDashboardCount(data.activeOrganizations, locale, t)} icon={<Building2 className="h-4 w-4" />} valueSize="compact" />
          <MetricCard label={t('master.dashboard.businessContext.users')} value={formatDashboardCount(data.totalUsers, locale, t)} icon={<Users className="h-4 w-4" />} valueSize="compact" />
          <MetricCard label={t('master.dashboard.businessContext.prospects')} value={formatDashboardCount(data.totalProspects, locale, t)} icon={<Users className="h-4 w-4" />} valueSize="compact" />
          <MetricCard
            label={t('master.dashboard.businessContext.mrr')}
            value={formatDashboardMrrMagnitude(
              data.mrr,
              data.mrrIncomplete,
              locale,
              t('master.dashboard.relative.unavailable'),
            )}
            hint={data.mrrIncomplete ? t('master.dashboard.businessContext.incomplete') : undefined}
            icon={<CreditCard className="h-4 w-4" />}
            valueSize="compact"
          />
        </div>
      )}
    </MasterPageSection>
  );
}

export function MasterDashboardView({ onViewChange }: MasterDashboardViewProps) {
  const { t, locale } = useLanguage();
  const tDash: MasterDashboardTranslate = (key, vars) =>
    t(key as Parameters<typeof t>[0], vars);
  const {
    data,
    loading,
    error,
    isStale,
    refresh,
    effectiveOverallStatus,
    projection,
    isManualRefreshing,
    isBackgroundRefreshing,
  } = useMasterDashboardOperational();

  const go = (view: string, params?: Record<string, string>) => navigate(onViewChange, view, params);

  if (loading && !data) {
    return (
      <>
        <MasterPageHeader
          title={t('master.dashboard.page.title')}
          description={t('master.dashboard.page.description')}
        />
        <MasterLoadingState variant="card" count={4} />
      </>
    );
  }

  if (error && !data) {
    return (
      <MasterErrorState
        title={t('master.dashboard.page.title')}
        error={error}
        onRetry={() => void refresh()}
      />
    );
  }

  if (!data) return null;

  return (
    <>
      <MasterPageHeader
        title={t('master.dashboard.page.title')}
        description={t('master.dashboard.page.description')}
        meta={
          <span className="text-xs text-muted-foreground">
            {t('master.dashboard.generatedAtLabel', {
              time:
                formatObservationTimeForLocale(data.generatedAt, locale) ||
                t('master.dashboard.relative.unavailable'),
            })}
            {isStale ? ` · ${t('master.dashboard.staleHint')}` : ''}
          </span>
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="sq-btn-secondary rounded-xl px-4 py-2 text-sm"
              onClick={() => go('platform-ops')}
            >
              <Server className="inline h-4 w-4 mr-1.5" aria-hidden />
              {t('master.dashboard.platformStatus.title')}
            </button>
          </div>
        }
      />

      <StatusHero
        data={data}
        effectiveOverallStatus={effectiveOverallStatus}
        showLastKnownCritical={Boolean(projection?.showLastKnownCritical)}
        retainedCriticalSignals={
          projection?.retainedCriticalSignals?.map((r) => ({
            presentationKey: r.presentationKey,
            summary: r.summary,
            affectedComponent: r.affectedComponent,
            sourceObservedAt: r.sourceObservedAt,
            uncertain: r.uncertain,
          })) ?? []
        }
        isStale={isStale}
        isManualRefreshing={isManualRefreshing}
        isBackgroundRefreshing={isBackgroundRefreshing}
        onRefresh={() => void refresh()}
        onNavigate={go}
        t={tDash}
        locale={locale}
      />
      <IncidentList
        incidents={data.incidents}
        observationAt={incidentsObservationTimestamp(data)}
        t={tDash}
        locale={locale}
        onNavigate={go}
      />
      <PlatformStatusCompact data={data} t={tDash} locale={locale} onNavigate={go} />
      <OrgAttentionList items={data.organizationsAttention} onNavigate={go} t={tDash} />
      <DomainSummaries data={data} t={tDash} locale={locale} onNavigate={go} />
      {data.support && data.support.openTickets > 0 && (
        <SupportSection support={data.support} onNavigate={go} t={tDash} locale={locale} />
      )}
      <ActivitySection activity={data.activity} onNavigate={go} t={tDash} locale={locale} />
      <BusinessContextSection data={data.businessContext} t={tDash} locale={locale} />
    </>
  );
}
