import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { SectionHeader, StatusChip } from '../../components/patterns';
import { ErrorState, SkeletonCard } from '../../components/patterns/states';
import type { AdminOrgBillingRowDto } from '../types/admin-billing.types';
import type { BillingSubscriptionOperationalDetailDto } from './types';
import {
  attentionReasonLabel,
  domainStatusTone,
  formatDateDe,
  formatMoneyCents,
  formatRelativeDe,
} from './billing.utils';
import {
  BillingAttentionChip,
  BillingHealthChip,
  BillingReconciliationChip,
} from './BillingStatusChips';
import { useBillingSubscriptionDetail } from './useBillingOperational';
import { paymentMethodStatusLabel } from '../components/billing/admin-billing.utils';
import { api } from '../../lib/api';
import { useLanguage } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/translations/en';

/** SUB-P2-PR-040/041 — read-only commercial snapshot (UX); not a financial mutation API. */
export interface MasterCommercialReadStateDto {
  organizationId: string;
  entitlement: {
    status: string;
    subscriptionStatus: string | null;
    active: boolean;
    inGracePeriod: boolean;
  } | null;
  contract: {
    subscriptionId: string | null;
    status: string;
    cancelAtPeriodEnd: boolean;
  } | null;
  dunning: {
    active: boolean;
    phase: string;
    inProductiveGrace: boolean;
  } | null;
  sectionErrors: Array<{ section: string; message: string }>;
}

const COMMERCIAL_DOMAIN_STATUS_I18N: Record<string, TranslationKey> = {
  DRAFT: 'status.draft',
  TRIALING: 'tenantBilling.status.trialing',
  ACTIVE: 'tenantBilling.status.active',
  PAUSED: 'tenantBilling.addons.status.PAUSED',
  PAST_DUE: 'tenantBilling.status.pastDue',
  CANCEL_SCHEDULED: 'tenantBilling.addons.status.SCHEDULED_CANCEL',
  CANCELLED: 'status.cancelled',
  INCOMPLETE: 'status.pending',
  NONE: 'common.none',
};

const COMMERCIAL_ENTITLEMENT_STATUS_I18N: Record<string, TranslationKey> = {
  ACTIVE: 'tenantBilling.addons.status.ACTIVE',
  TRIALING: 'tenantBilling.addons.status.TRIALING',
  GRACE_PERIOD: 'tenantBilling.addons.status.GRACE_PERIOD',
  SCHEDULED_CANCEL: 'tenantBilling.addons.status.SCHEDULED_CANCEL',
  PAUSED: 'tenantBilling.addons.status.PAUSED',
  INACTIVE: 'tenantBilling.addons.status.INACTIVE',
};

export type CommercialFetchPhase = 'idle' | 'loading' | 'ready' | 'error';

export function isUsableCommercialReadState(
  state: unknown,
): state is MasterCommercialReadStateDto {
  if (!state || typeof state !== 'object') return false;
  const candidate = state as MasterCommercialReadStateDto;
  return typeof candidate.organizationId === 'string' && candidate.organizationId.length > 0;
}

/** Domain status from a validated commercial snapshot only; null when snapshot is absent or invalid. */
export function resolveCommercialDomainStatus(
  state: MasterCommercialReadStateDto | null | undefined,
): string | null {
  if (!isUsableCommercialReadState(state)) return null;
  if (state.contract?.status) return state.contract.status;
  if (state.entitlement?.subscriptionStatus) return state.entitlement.subscriptionStatus;
  if (state.entitlement?.active) return 'ACTIVE';
  return 'NONE';
}

export interface LifecycleDomainDisplay {
  statusCode: string;
  label: string;
  source: 'commercial' | 'operational';
  commercialLoading: boolean;
  commercialFetchError: string | null;
}

export function buildLifecycleDomainDisplay(args: {
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  commercialPhase: CommercialFetchPhase;
  commercialError: string | null;
  commercialState: MasterCommercialReadStateDto | null;
  operationalStatus: string;
  operationalLabel: string;
}): LifecycleDomainDisplay {
  const commercialStatus = resolveCommercialDomainStatus(args.commercialState);
  const operational = {
    statusCode: args.operationalStatus,
    label: args.operationalLabel,
    source: 'operational' as const,
  };

  if (args.commercialPhase === 'loading') {
    return {
      ...operational,
      commercialLoading: true,
      commercialFetchError: null,
    };
  }

  if (args.commercialPhase === 'error' || commercialStatus === null) {
    return {
      ...operational,
      commercialLoading: false,
      commercialFetchError: args.commercialError,
    };
  }

  return {
    statusCode: commercialStatus,
    label: masterCommercialDomainStatusLabel(args.t, commercialStatus),
    source: 'commercial',
    commercialLoading: false,
    commercialFetchError: null,
  };
}

export async function fetchMasterCommercialReadState(
  organizationId: string,
): Promise<MasterCommercialReadStateDto> {
  const res = await api.billing.masterSubscriptionGet(organizationId, '/commercial-read-state');
  if (!isUsableCommercialReadState(res)) {
    throw new Error('Commercial read-state response was empty or invalid');
  }
  return res;
}

export function useMasterCommercialReadState(organizationId: string, loadErrorFallback: string) {
  const [commercialPhase, setCommercialPhase] = useState<CommercialFetchPhase>('idle');
  const [commercialState, setCommercialState] = useState<MasterCommercialReadStateDto | null>(null);
  const [commercialError, setCommercialError] = useState<string | null>(null);

  const loadCommercial = useCallback(async () => {
    setCommercialPhase('loading');
    setCommercialError(null);
    try {
      const snapshot = await fetchMasterCommercialReadState(organizationId);
      setCommercialState(snapshot);
      setCommercialPhase('ready');
    } catch (error) {
      setCommercialState(null);
      setCommercialPhase('error');
      setCommercialError(error instanceof Error ? error.message : loadErrorFallback);
    }
  }, [organizationId, loadErrorFallback]);

  useEffect(() => {
    void loadCommercial();
  }, [loadCommercial]);

  return { commercialState, commercialPhase, commercialError, loadCommercial };
}

export function masterCommercialDomainStatusLabel(
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string,
  status: string | null | undefined,
): string {
  if (!status) return t('common.none');
  const key = COMMERCIAL_DOMAIN_STATUS_I18N[status];
  return key ? t(key) : status;
}

function masterCommercialEntitlementStatusLabel(
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string,
  status: string | null | undefined,
): string {
  if (!status) return t('common.none');
  const key = COMMERCIAL_ENTITLEMENT_STATUS_I18N[status];
  return key ? t(key) : status;
}

export function operationalDetailToBillingRow(
  detail: BillingSubscriptionOperationalDetailDto,
): AdminOrgBillingRowDto {
  return {
    organization: {
      id: detail.organizationId,
      companyName: detail.companyName,
      status: detail.organizationStatus,
    },
    subscription: detail.subscriptionId
      ? {
          id: detail.subscriptionId,
          status: detail.domainStatus,
          lockVersion: detail.lockVersion ?? undefined,
          currentPeriodStart: null,
          currentPeriodEnd: detail.currentPeriodEnd,
          trialEndAt: detail.trial.endsAt,
          startedAt: detail.startedAt,
          cancelAt: detail.cancelAt,
          cancelAtPeriodEnd: detail.cancelAtPeriodEnd,
          billingAnchorDay: detail.billingAnchorDay,
          stripeCustomerId: detail.stripeCustomerId,
          stripeSubscriptionId: detail.stripeSubscriptionId,
        }
      : null,
    contract: {
      productKey: detail.productKey,
      productName: detail.tariffLabel,
      priceBookId: null,
      priceBookName: detail.priceBookName,
      priceVersionId: detail.priceVersionId,
      priceVersionLabel: detail.priceVersionLabel,
      priceVersionStatus: null,
    },
    tariffLabel: detail.tariffLabel,
    products: [],
    connectedVehicleCount: detail.connectedVehicleCount,
    billableVehicleCount: detail.billableVehicleCount,
    currentTier: null,
    priceStatus: 'OK',
    projectedMonthlyAmountCents: detail.projectedMonthlyAmountCents,
    paymentMethodStatus: detail.paymentMethodStatus,
    lastInvoice: detail.lastInvoice,
    openAmountCents: detail.openAmountCents,
    nextChargeAt: detail.nextChargeAt,
    syncStatus: detail.syncStatus,
      nextInvoicePreview: {
        subtotalCents: null,
        totalCents: null,
        calculationStatus: 'OK',
        billableVehicleCount: detail.billableVehicleCount,
      },
    warnings: detail.warnings,
  };
}

interface BillingSubscriptionDetailViewProps {
  organizationId: string;
  onBack: () => void;
  onOpenOrganization?: (organizationId: string) => void;
  onManageContract?: (row: AdminOrgBillingRowDto) => void;
}

export function BillingSubscriptionDetailView({
  organizationId,
  onBack,
  onOpenOrganization,
  onManageContract,
}: BillingSubscriptionDetailViewProps) {
  const { t } = useLanguage();
  const { detail, loading, error, refresh } = useBillingSubscriptionDetail(organizationId);
  const commercialLoadErrorFallback = t('tenantBilling.overview.loadError');
  const { commercialState, commercialPhase, commercialError, loadCommercial } =
    useMasterCommercialReadState(organizationId, commercialLoadErrorFallback);

  const lifecycleDomain = useMemo(() => {
    if (!detail) {
      return null;
    }
    return buildLifecycleDomainDisplay({
      t,
      commercialPhase,
      commercialError,
      commercialState,
      operationalStatus: detail.domainStatus,
      operationalLabel: detail.domainStatusLabel,
    });
  }, [t, commercialPhase, commercialError, commercialState, detail]);

  const refreshAll = useCallback(async () => {
    await Promise.all([refresh(), loadCommercial()]);
  }, [refresh, loadCommercial]);

  const commercialReady = isUsableCommercialReadState(commercialState);
  const entitlementMisaligned =
    commercialReady &&
    commercialState.contract?.status &&
    commercialState.entitlement?.subscriptionStatus &&
    commercialState.contract.status !== commercialState.entitlement.subscriptionStatus;

  const billingRow = useMemo(
    () => (detail ? operationalDetailToBillingRow(detail) : null),
    [detail],
  );

  if (loading && !detail) {
    return (
      <div className="space-y-4" data-testid="master-billing-subscription-detail">
        <SkeletonCard className="h-10 w-40" />
        <SkeletonCard className="h-32" />
        <SkeletonCard className="h-64" />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <ErrorState
        title={t('tenantBilling.overview.loadError')}
        description={error ?? t('tenantBilling.overview.loadError')}
        onRetry={() => void refreshAll()}
      />
    );
  }

  const domainStatusLabelText = lifecycleDomain?.label ?? detail.domainStatusLabel;
  const domainToneStatus = lifecycleDomain?.statusCode ?? detail.domainStatus;

  return (
    <div className="space-y-5" data-testid="master-billing-subscription-detail">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" size="sm" variant="outline" onClick={onBack}>
          <ArrowLeft className="w-4 h-4 mr-1" />
          {t('common.back')}
        </Button>
        {onOpenOrganization ? (
          <Button type="button" size="sm" variant="ghost" onClick={() => onOpenOrganization(organizationId)}>
            Organisation anzeigen
          </Button>
        ) : null}
        {billingRow && onManageContract ? (
          <Button type="button" size="sm" onClick={() => onManageContract(billingRow)}>
            Vertragsaktionen
          </Button>
        ) : null}
      </div>

      <div className="surface-premium p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">{detail.companyName}</h2>
            <p className="text-sm text-muted-foreground mt-1">
              {detail.tariffLabel ?? t('common.none')} · {t('tenantBilling.overview.nextCharge')}{' '}
              {formatRelativeDe(detail.nextChargeAt)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <BillingAttentionChip attention={detail.attention} />
            <StatusChip
              tone={domainStatusTone(domainToneStatus)}
              dot
              className="!text-xs"
              title={
                lifecycleDomain?.commercialFetchError
                  ? lifecycleDomain.commercialFetchError
                  : t('tenantBilling.overview.contractStatus')
              }
            >
              {domainStatusLabelText}
            </StatusChip>
            {lifecycleDomain?.commercialFetchError ? (
              <StatusChip tone="warning" className="!text-xs" title={lifecycleDomain.commercialFetchError}>
                {t('fleetHealthService.kpi.unavailable')}
              </StatusChip>
            ) : null}
            {commercialReady && commercialState.dunning?.active ? (
              <StatusChip tone="warning" className="!text-xs">
                {t('tenantBilling.addons.status.GRACE_PERIOD')}
              </StatusChip>
            ) : null}
            <BillingHealthChip health={detail.billingHealth} />
            <BillingReconciliationChip health={detail.reconciliationHealth} />
          </div>
        </div>

        {detail.warnings.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {detail.warnings.map((code: string) => (
              <StatusChip key={code} tone="warning" className="!text-xs">
                {attentionReasonLabel(code)}
              </StatusChip>
            ))}
          </div>
        ) : null}
        {lifecycleDomain?.commercialFetchError ? (
          <p className="text-sm text-[color:var(--status-warning)]">{lifecycleDomain.commercialFetchError}</p>
        ) : null}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="surface-premium p-5 space-y-3">
          <SectionHeader title={t('master.organizations.lifecycle.title')} />
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted-foreground">{t('tenantBilling.overview.contractStatus')}</dt>
            <dd className="flex flex-wrap items-center gap-2">
              <StatusChip tone={domainStatusTone(domainToneStatus)} className="!text-xs">
                {domainStatusLabelText}
              </StatusChip>
              {entitlementMisaligned ? (
                <StatusChip tone="warning" className="!text-xs" title={t('dashboard.dataTrust.insightsUnavailable')}>
                  {masterCommercialEntitlementStatusLabel(t, commercialState.entitlement?.status)}
                </StatusChip>
              ) : null}
            </dd>
            {commercialReady && commercialState.entitlement ? (
              <>
                <dt className="text-muted-foreground">{t('master.organizations.iam.col.status')}</dt>
                <dd>{masterCommercialEntitlementStatusLabel(t, commercialState.entitlement.status)}</dd>
              </>
            ) : null}
            <dt className="text-muted-foreground">{t('tenantBilling.tariff.summary.contractStart')}</dt>
            <dd>{formatDateDe(detail.startedAt)}</dd>
            <dt className="text-muted-foreground">{t('tenantBilling.status.trialing')}</dt>
            <dd>
              {detail.trial.active
                ? `${detail.trial.source} · ${formatDateDe(detail.trial.endsAt)}`
                : t('common.none')}
            </dd>
            <dt className="text-muted-foreground">{t('tenantBilling.tariff.summary.cancellationStatus')}</dt>
            <dd>{detail.cancelAtPeriodEnd ? formatDateDe(detail.cancelAt) : t('common.none')}</dd>
          </dl>
        </section>

        <section className="surface-premium p-5 space-y-3">
          <SectionHeader title="Abrechnungsgesundheit" />
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted-foreground">Zahlungsmethode</dt>
            <dd>{paymentMethodStatusLabel(detail.paymentMethodStatus)}</dd>
            <dt className="text-muted-foreground">Offener Betrag</dt>
            <dd>{formatMoneyCents(detail.openAmountCents)}</dd>
            <dt className="text-muted-foreground">Letzte Fehlzahlung</dt>
            <dd>{formatDateDe(detail.lastFailedPaymentAt)}</dd>
            <dt className="text-muted-foreground">Offene Abweichungen</dt>
            <dd>{detail.openDriftCount}</dd>
          </dl>
        </section>

        <section className="surface-premium p-5 space-y-3">
          <SectionHeader title="Kommerziell" />
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted-foreground">Plan</dt>
            <dd>{detail.tariffLabel ?? '—'}</dd>
            <dt className="text-muted-foreground">Preisversion</dt>
            <dd>{detail.priceVersionLabel ?? '—'}</dd>
            <dt className="text-muted-foreground">Preisbuch</dt>
            <dd>{detail.priceBookName ?? '—'}</dd>
            <dt className="text-muted-foreground">Prognose / Monat</dt>
            <dd>{formatMoneyCents(detail.projectedMonthlyAmountCents)}</dd>
            <dt className="text-muted-foreground">Fahrzeuge</dt>
            <dd>
              {detail.connectedVehicleCount} verbunden · {detail.billableVehicleCount} abrechenbar
            </dd>
          </dl>
        </section>

        <section className="surface-premium p-5 space-y-3">
          <SectionHeader title="Technische Details" description="Nur für Ops — keine Source of Truth" />
          <dl className="grid grid-cols-1 gap-y-2 text-xs font-mono text-muted-foreground break-all">
            <div>Stripe Customer: {detail.stripeCustomerId ?? '—'}</div>
            <div>Stripe Subscription: {detail.stripeSubscriptionId ?? '—'}</div>
            <div>Sync: {detail.syncStatus}</div>
            <div>Aktualisiert: {formatDateDe(detail.updatedAt)}</div>
          </dl>
        </section>
      </div>
    </div>
  );
}
