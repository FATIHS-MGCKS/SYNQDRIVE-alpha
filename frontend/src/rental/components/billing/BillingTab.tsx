import { useEffect, useMemo, useState } from 'react';
import { PageHeader } from '../../../components/patterns/page-header';
import { Button } from '../../../components/ui/button';
import { EmptyState, SkeletonCard } from '../../../components/patterns/states';
import { useLanguage } from '../../../i18n/LanguageContext';
import { useRentalOrg } from '../../RentalContext';
import { getBillingStripeUiState } from './billing-stripe-ui';
import { useBillingStripeActions } from './useBillingStripeActions';
import { Icon } from '../ui/Icon';
import { useBillingSubscriptionOverview } from './useBillingSubscriptionOverview';
import { useBillingTariffVehicles } from './useBillingTariffVehicles';
import { api } from '../../../lib/api';
import {
  billingQueryKeys,
  parseBillingPaginated,
  serializeBillingQueryKey,
} from './billing-query.utils';
import type { BillingInvoicesQuery } from './useBillingInvoices';
import { useBillingQuery } from './useBillingQuery';
import { useBillingPaymentMethods } from './useBillingPaymentMethods';
import type { TenantInvoiceListItemDto } from '../../types/billing.types';
import { TenantSubscriptionTabBar } from './TenantSubscriptionTabBar';
import {
  buildTenantBillingSubTabSearch,
  readTenantBillingSubTab,
  type TenantSubscriptionSubTab,
} from './tenant-billing-navigation';
import { overviewHeaderBadge } from './tenant-billing-overview.utils';
import { TenantBillingOverviewTab } from './TenantBillingOverviewTab';
import { TenantBillingTariffVehiclesTab } from './TenantBillingTariffVehiclesTab';
import { TenantBillingAddOnsTab } from './TenantBillingAddOnsTab';
import { TenantBillingInvoicesTab } from './TenantBillingInvoicesTab';
import { TenantBillingPaymentMethodTab } from './TenantBillingPaymentMethodTab';
import { TenantBillingProblemPanel } from './TenantBillingProblemPanel';

const INVOICES_LIST_DEFAULT_QUERY: BillingInvoicesQuery = {
  page: 1,
  pageSize: 20,
  sort: '-invoiceDate',
};

const LAST_PAID_INVOICE_QUERY: BillingInvoicesQuery = {
  page: 1,
  pageSize: 1,
  status: 'PAID',
  sort: '-invoiceDate',
};

const LAST_PAID_INVOICE_QUERY_KEY = serializeBillingQueryKey(LAST_PAID_INVOICE_QUERY);

function syncBillingSubTabUrl(subTab: TenantSubscriptionSubTab) {
  const nextUrl = `${window.location.pathname}${buildTenantBillingSubTabSearch(subTab, window.location.search)}`;
  window.history.replaceState(null, '', nextUrl);
}

export function BillingTab() {
  const { t } = useLanguage();
  const { orgId, hasPermission, loading: orgLoading } = useRentalOrg();
  const canRead = hasPermission('billing', 'read');
  const canWrite = hasPermission('billing', 'write');
  const [subTab, setSubTab] = useState<TenantSubscriptionSubTab>(() =>
    readTenantBillingSubTab(window.location.search),
  );
  const [invoicesTabActivated, setInvoicesTabActivated] = useState(
    () => readTenantBillingSubTab(window.location.search) === 'invoices',
  );
  const [invoicesListQuery, setInvoicesListQuery] = useState<BillingInvoicesQuery>({
    ...INVOICES_LIST_DEFAULT_QUERY,
  });

  const overviewQuery = useBillingSubscriptionOverview(orgId);
  const tariffVehicles = useBillingTariffVehicles(orgId);
  const paymentMethods = useBillingPaymentMethods(orgId);

  const billingFetchEnabled = canRead && Boolean(orgId);

  const invoicesListQueryKey = serializeBillingQueryKey(invoicesListQuery);
  const invoicesListQueryResult = useBillingQuery({
    orgId,
    enabled: billingFetchEnabled && invoicesTabActivated,
    deps: [billingQueryKeys.invoices(orgId ?? '', invoicesListQueryKey)],
    fetcher: async (signal) => {
      const payload = await api.billing.orgInvoices(orgId, invoicesListQuery, { signal });
      return parseBillingPaginated<TenantInvoiceListItemDto>(payload);
    },
  });

  const lastPaidInvoiceQueryResult = useBillingQuery({
    orgId,
    enabled: billingFetchEnabled && subTab === 'overview',
    deps: [billingQueryKeys.invoices(orgId ?? '', `overview-last-paid:${LAST_PAID_INVOICE_QUERY_KEY}`)],
    fetcher: async (signal) => {
      const payload = await api.billing.orgInvoices(orgId, LAST_PAID_INVOICE_QUERY, { signal });
      return parseBillingPaginated<TenantInvoiceListItemDto>(payload);
    },
  });

  const lastPaidInvoice = lastPaidInvoiceQueryResult.data?.data[0] ?? null;

  const overview = overviewQuery.overview;
  const summary = overviewQuery.summary;

  const stripeState = useMemo(
    () =>
      getBillingStripeUiState({
        stripeConfigured: paymentMethods.data?.configured ?? summary?.stripeConfigured,
        stripePortalPrepared: summary?.stripePortalPrepared,
      }),
    [paymentMethods.data?.configured, summary],
  );
  const stripeActions = useBillingStripeActions(orgId, stripeState, canWrite);

  const paymentMethodList = paymentMethods.data?.paymentMethods ?? [];

  const navigateSubTab = (tab: TenantSubscriptionSubTab) => {
    if (tab === 'invoices') {
      setInvoicesTabActivated(true);
    }
    setSubTab(tab);
    syncBillingSubTabUrl(tab);
  };

  useEffect(() => {
    syncBillingSubTabUrl(subTab);
  }, [subTab]);

  useEffect(() => {
    if (subTab === 'invoices') {
      setInvoicesTabActivated(true);
    }
  }, [subTab]);

  const headerBadge = overviewHeaderBadge(overview);

  const reloadAll = () =>
    Promise.allSettled([
      overviewQuery.reload(),
      tariffVehicles.reloadAll(),
      lastPaidInvoiceQueryResult.reload(),
      invoicesListQueryResult.reload(),
      paymentMethods.reload(),
    ]);

  if (orgLoading) {
    return (
      <div className="max-w-[1200px] mx-auto space-y-4 p-1 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <SkeletonCard className="h-10 w-56" />
        <SkeletonCard className="h-64" />
      </div>
    );
  }

  if (!canRead) {
    return (
      <div className="max-w-[1200px] mx-auto pb-[max(1rem,env(safe-area-inset-bottom))]">
        <EmptyState
          icon={<Icon name="lock" className="w-5 h-5" />}
          title={t('tenantBilling.shell.noAccess.title')}
          description={t('tenantBilling.shell.noAccess.description')}
        />
      </div>
    );
  }

  if (!orgId) {
    return (
      <div className="max-w-[1200px] mx-auto pb-[max(1rem,env(safe-area-inset-bottom))]">
        <PageHeader title={t('tenantBilling.shell.title')} />
        <EmptyState title={t('tenantBilling.shell.orgMissingTitle')} />
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto space-y-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <PageHeader
        title={t('tenantBilling.shell.title')}
        status={
          headerBadge ? (
            <span
              className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-semibold ${headerBadge.tone}`}
            >
              {overview?.contract?.statusLabel ?? headerBadge.label}
            </span>
          ) : undefined
        }
        actions={
          <Button type="button" variant="outline" size="sm" onClick={() => void reloadAll()}>
            {t('tenantBilling.shell.refresh')}
          </Button>
        }
      />

      <p className="text-[12px] text-muted-foreground leading-relaxed max-w-3xl -mt-2">
        {t('billing.saasOnlyHint')}
      </p>

      <TenantSubscriptionTabBar activeTab={subTab} onTabChange={navigateSubTab} />

      {(subTab === 'invoices' || subTab === 'payment-method' || subTab === 'overview') &&
      (overview?.contract?.status === 'PAST_DUE' ||
        overview?.warnings.some((warning) => warning.severity === 'critical')) ? (
        <TenantBillingProblemPanel
          overview={overview}
          canWrite={canWrite}
          onViewInvoices={() => navigateSubTab('invoices')}
          onManagePaymentMethod={() => navigateSubTab('payment-method')}
          onOpenPortal={canWrite ? () => void stripeActions.openCustomerPortal() : undefined}
          portalLoading={stripeActions.loading}
        />
      ) : null}

      {subTab === 'overview' ? (
        <TenantBillingOverviewTab
          overview={overview}
          loading={overviewQuery.loading}
          error={overviewQuery.error}
          onRetry={overviewQuery.reload}
          lastPaidInvoice={lastPaidInvoice}
          lastPaidInvoiceLoading={lastPaidInvoiceQueryResult.loading}
          lastPaidInvoiceError={lastPaidInvoiceQueryResult.error}
          canWrite={canWrite}
          onManagePaymentMethod={() => navigateSubTab('payment-method')}
          onViewInvoices={() => navigateSubTab('invoices')}
          onOpenPortal={canWrite ? () => void stripeActions.openCustomerPortal() : undefined}
        />
      ) : null}

      {subTab === 'tariff-vehicles' ? (
        <TenantBillingTariffVehiclesTab data={tariffVehicles} />
      ) : null}

      {subTab === 'addons' ? (
        <TenantBillingAddOnsTab
          overview={overview}
          loading={overviewQuery.loading}
          error={overviewQuery.error}
          onRetry={overviewQuery.reload}
        />
      ) : null}

      {subTab === 'invoices' ? (
        <TenantBillingInvoicesTab
          orgId={orgId}
          invoices={invoicesListQueryResult.data?.data ?? []}
          loading={invoicesListQueryResult.loading}
          error={invoicesListQueryResult.error}
          meta={invoicesListQueryResult.data?.meta ?? null}
          query={invoicesListQuery}
          onQueryChange={setInvoicesListQuery}
          onRetry={invoicesListQueryResult.reload}
          canWrite={canWrite}
          onManagePaymentMethod={() => navigateSubTab('payment-method')}
        />
      ) : null}

      {subTab === 'payment-method' ? (
        <TenantBillingPaymentMethodTab
          orgId={orgId}
          paymentMethods={paymentMethodList}
          stripeState={stripeState}
          canUseStripePayments={stripeActions.canUseStripePayments}
          canWrite={canWrite}
          loading={paymentMethods.loading}
          error={paymentMethods.error}
          onRetry={paymentMethods.reload}
          onOpenPortal={() => void stripeActions.openCustomerPortal()}
          portalLoading={stripeActions.loading}
          portalError={stripeActions.error}
          onChanged={() => void paymentMethods.reload()}
        />
      ) : null}
    </div>
  );
}
