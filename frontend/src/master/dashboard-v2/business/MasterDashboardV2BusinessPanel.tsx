import { Building2, Coins, Users } from 'lucide-react';
import { MetricCard } from '../../../components/patterns';
import { useLanguage } from '../../../i18n/LanguageContext';
import { MasterPageSection } from '../../shell';
import type { MasterDashboardTranslate } from '../../dashboard/dashboard.utils';
import {
  businessSectionStatusMessage,
  formatBusinessOrgCount,
  formatFinancialMoneyKpi,
  financialStripeTestWatermark,
} from './master-dashboard-v2-business-presentation';
import type {
  MasterDashboardV2FinancialSectionPayload,
  MasterDashboardV2OrganizationsSectionPayload,
} from './master-dashboard-v2-business.types';
import { useMasterDashboardV2BusinessHub } from './useMasterDashboardV2BusinessHub';

function FinancialBody({
  payload,
  t,
  locale,
}: {
  payload: MasterDashboardV2FinancialSectionPayload;
  t: MasterDashboardTranslate;
  locale: ReturnType<typeof useLanguage>['locale'];
}) {
  const mrrWatermark = financialStripeTestWatermark(payload.contractedMrr, t);
  const mrrLabel =
    mrrWatermark != null
      ? `${t('master.dashboard.v2.business.financial.mrr')} · ${mrrWatermark}`
      : t('master.dashboard.v2.business.financial.mrr');

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div data-testid="master-dashboard-v2-business-metric-mrr">
        <MetricCard
          label={mrrLabel}
          value={formatFinancialMoneyKpi(payload.contractedMrr, locale, t)}
          icon={<Coins className="h-4 w-4" aria-hidden />}
          valueSize="compact"
        />
      </div>
      <div data-testid="master-dashboard-v2-business-metric-invoiced">
        <MetricCard
          label={t('master.dashboard.v2.business.financial.invoicedRecurring')}
          value={formatFinancialMoneyKpi(payload.invoicedRecurring, locale, t)}
          icon={<Coins className="h-4 w-4" aria-hidden />}
          valueSize="compact"
        />
      </div>
      <div data-testid="master-dashboard-v2-business-metric-cash">
        <MetricCard
          label={t('master.dashboard.v2.business.financial.collectedCash')}
          value={formatFinancialMoneyKpi(payload.collectedCash, locale, t)}
          icon={<Coins className="h-4 w-4" aria-hidden />}
          valueSize="compact"
        />
      </div>
      <div data-testid="master-dashboard-v2-business-metric-receivables">
        <MetricCard
          label={t('master.dashboard.v2.business.financial.receivables')}
          value={formatFinancialMoneyKpi(payload.receivables, locale, t)}
          icon={<Coins className="h-4 w-4" aria-hidden />}
          valueSize="compact"
        />
      </div>
    </div>
  );
}

function OrganizationsBody({
  payload,
  t,
  locale,
}: {
  payload: MasterDashboardV2OrganizationsSectionPayload;
  t: MasterDashboardTranslate;
  locale: ReturnType<typeof useLanguage>['locale'];
}) {
  const { lifecycle, platformUsers } = payload;
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <div data-testid="master-dashboard-v2-business-metric-orgs-active">
        <MetricCard
          label={t('master.dashboard.v2.business.organizations.active')}
          value={formatBusinessOrgCount(lifecycle.active, locale, t)}
          icon={<Building2 className="h-4 w-4" aria-hidden />}
          valueSize="compact"
        />
      </div>
      <div data-testid="master-dashboard-v2-business-metric-orgs-total">
        <MetricCard
          label={t('master.dashboard.v2.business.organizations.total')}
          value={formatBusinessOrgCount(lifecycle.total, locale, t)}
          icon={<Building2 className="h-4 w-4" aria-hidden />}
          valueSize="compact"
        />
      </div>
      <div data-testid="master-dashboard-v2-business-metric-platform-users">
        <MetricCard
          label={t('master.dashboard.v2.business.organizations.platformUsers')}
          value={formatBusinessOrgCount(platformUsers, locale, t)}
          icon={<Users className="h-4 w-4" aria-hidden />}
          valueSize="compact"
        />
      </div>
    </div>
  );
}

export function MasterDashboardV2BusinessPanel({ enabled }: { enabled: boolean }) {
  const { t: translate, locale } = useLanguage();
  const t = translate as MasterDashboardTranslate;
  const {
    financialAvailability,
    financialPayload,
    organizationsAvailability,
    organizationsPayload,
    loading,
    error,
    reload,
  } = useMasterDashboardV2BusinessHub(enabled);

  const financialStatus = businessSectionStatusMessage(
    financialAvailability === 'MISSING' ? undefined : financialAvailability,
    t,
    'master.dashboard.v2.business.financial.status.blockedExternal',
    'master.dashboard.v2.business.financial.status.unavailable',
  );
  const orgStatus = businessSectionStatusMessage(
    organizationsAvailability === 'MISSING' ? undefined : organizationsAvailability,
    t,
    'master.dashboard.v2.business.organizations.status.blockedExternal',
    'master.dashboard.v2.business.organizations.status.unavailable',
  );

  return (
    <div
      data-testid="master-dashboard-v2-hub-panel-business"
      data-feux-screen-id="master.dashboard.v2.business"
      role="tabpanel"
      id="master-dashboard-v2-hub-panel-business"
      aria-labelledby="master-dashboard-v2-hub-tab-control-business"
      className="min-w-0 space-y-4"
    >
      <MasterPageSection variant="card" className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-foreground">
            {t('master.dashboard.v2.business.financial.title')}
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
          <p className="text-sm text-muted-foreground" data-testid="master-dashboard-v2-business-financial-loading">
            {t('master.dashboard.v2.business.financial.loading')}
          </p>
        ) : null}
        {!loading && error ? (
          <p className="text-sm text-[color:var(--status-critical-ink)]" role="alert">
            {t('master.dashboard.v2.business.financial.loadFailed')}
          </p>
        ) : null}
        {!loading && !error && financialStatus ? (
          <p className="text-sm text-muted-foreground">{financialStatus}</p>
        ) : null}
        {!loading && !error && financialAvailability === 'READY' && financialPayload ? (
          <FinancialBody payload={financialPayload} t={t} locale={locale} />
        ) : null}
      </MasterPageSection>

      <MasterPageSection variant="card" className="min-w-0">
        <h2 className="mb-3 text-base font-semibold text-foreground">
          {t('master.dashboard.v2.business.organizations.title')}
        </h2>
        {!loading && orgStatus ? <p className="mb-2 text-sm text-muted-foreground">{orgStatus}</p> : null}
        {!loading && !error && organizationsAvailability === 'READY' && organizationsPayload ? (
          <OrganizationsBody payload={organizationsPayload} t={t} locale={locale} />
        ) : null}
      </MasterPageSection>
    </div>
  );
}