import {
  Building2, ExternalLink, AlertTriangle, RefreshCw,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  DataTable, StatusChip, EmptyState, MetricCard, SectionHeader,
  HealthStatusChip, StatusDot, fleetVehicleStatusTone, onlineSignalTone,
} from '../../components/patterns';
import type { DataTableColumn } from '../../components/patterns';
import {
  MasterPageHeader, MasterLoadingState, MasterErrorState, MasterPageSection,
} from '../shell';
import { Button } from '../../components/ui/button';
import { api, getErrorMessage } from '../../lib/api';
import { toast } from 'sonner';
import { useOrganizationDetail } from '../organizations/useOrganizationsOperational';
import {
  ORG_DETAIL_TABS,
  type BillingOrganizationRow,
  type OrgActivityRow,
  type OrgDetailTab,
  type OrgVehicleRow,
} from '../organizations/types';
import {
  MasterOrganizationIamTab,
  type MasterOrgIamSecurityNav,
} from '../organizations/MasterOrganizationIamTab';
import type { useMasterOrganizationIamMutations } from '../organizations/useMasterOrganizationIamMutations';
import {
  attentionDrilldownTab,
  attentionReasonLabel,
  attentionSeverityTone,
  billingHealthLabel,
  billingHealthTone,
  connectivityHealthLabel,
  connectivityHealthTone,
  maskId,
  orgStatusTone,
  readOrgTabFromUrl,
  subscriptionStatusTone,
  writeOrgTabToUrl,
} from '../organizations/org.utils';
import type { OrganizationOperationalDetailDto } from '../organizations/types';
import { OrganizationProductsTab } from './organization-products/OrganizationProductsTab';
import { OrganizationLifecycleSettings } from './OrganizationLifecycleSettings';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  formatDashboardObservationDate,
  formatDashboardRelativeSince,
} from '../dashboard/master-dashboard-format';
import {
  buildLifecycleDomainDisplay,
  masterCommercialDomainStatusLabel,
  useMasterCommercialReadState,
} from '../billing/BillingSubscriptionDetailView';

interface OrganizationDetailViewProps {
  orgId: string;
  onBack: () => void;
  onOpenBillingCenter?: (orgId: string) => void;
  onNavigateToVehicle?: (vehicleId: string) => void;
  onPatchOrganization: (
    orgId: string,
    data: Record<string, unknown>,
    onSuccess?: () => void | Promise<void>,
  ) => Promise<void>;
  onRefreshOperationalList?: () => Promise<void>;
  iamMutations: ReturnType<typeof useMasterOrganizationIamMutations>;
  onNavigateSecurityAccess: (nav: MasterOrgIamSecurityNav) => void;
}

function IssuesSection({
  detail,
  onTab,
}: {
  detail: OrganizationOperationalDetailDto;
  onTab: (tab: OrgDetailTab) => void;
}) {
  if (detail.attention.reasons.length === 0) return null;
  const reasons = detail.attention.reasons.slice(0, 5);
  return (
    <MasterPageSection title="Handlungsbedarf" className="border-[color:var(--status-watch)]/30">
      <ul className="space-y-2">
        {reasons.map((code) => (
          <li key={code} className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <StatusChip
                tone={code.includes('CRITICAL') || code === 'RECONCILIATION_DRIFT' ? 'critical' : 'warning'}
                className="!text-xs shrink-0"
              >
                {code.includes('CRITICAL') || code === 'RECONCILIATION_DRIFT' ? 'Kritisch' : 'Warnung'}
              </StatusChip>
              <span className="text-sm truncate">{attentionReasonLabel(code)}</span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onTab(attentionDrilldownTab(code) as OrgDetailTab)}
            >
              Öffnen
            </Button>
          </li>
        ))}
      </ul>
    </MasterPageSection>
  );
}

function OverviewTab({
  detail,
  onTab,
}: {
  detail: OrganizationOperationalDetailDto;
  onTab: (tab: OrgDetailTab) => void;
}) {
  const { locale } = useLanguage();
  const unavailable = '—';
  const conn = detail.connectivity;
  return (
    <div className="space-y-4">
      <IssuesSection detail={detail} onTab={onTab} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatusChip tone={orgStatusTone(detail.orgStatus)} dot className="justify-center py-3">
          Organisation: {detail.orgStatusLabel}
        </StatusChip>
        <StatusChip tone={billingHealthTone(detail.billingHealth)} dot className="justify-center py-3">
          Abrechnung: {billingHealthLabel(detail.billingHealth)}
        </StatusChip>
        <StatusChip tone={connectivityHealthTone(detail.connectivityHealth)} dot className="justify-center py-3">
          Konnektivität: {connectivityHealthLabel(detail.connectivityHealth)}
        </StatusChip>
        <StatusChip
          tone={
            detail.integrations.some((i) => i.status === 'ERROR')
              ? 'critical'
              : detail.integrations.some((i) => i.status === 'ACTIVE')
                ? 'success'
                : 'neutral'
          }
          dot
          className="justify-center py-3"
        >
          Integrationen:{' '}
          {detail.integrations.some((i) => i.status === 'ERROR')
            ? 'Fehler'
            : detail.integrations.filter((i) => i.status === 'ACTIVE').length > 0
              ? 'OK'
              : '—'}
        </StatusChip>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button type="button" onClick={() => onTab('users')} className="text-left">
          <MetricCard label="Aktive Nutzer" value={String(detail.activeMembershipCount)} />
        </button>
        <button type="button" onClick={() => onTab('vehicles')} className="text-left">
          <MetricCard
            label="Fahrzeuge"
            value={`${detail.connectedVehicleCount} / ${detail.billableVehicleCount}`}
          />
        </button>
        <button type="button" onClick={() => onTab('billing')} className="text-left">
          <MetricCard label="Tarif" value={detail.tariffLabel ?? '—'} />
        </button>
        <button type="button" onClick={() => onTab('billing')} className="text-left">
          <MetricCard
            label="Nächste Abbuchung"
            value={formatDashboardObservationDate(detail.nextChargeAt, locale, unavailable)}
          />
        </button>
      </div>

      {detail.integrations.length > 0 && (
        <MasterPageSection title="Integrationen">
          <div className="flex flex-wrap gap-2 text-sm">
            {detail.integrations.slice(0, 4).map((i) => (
              <span key={i.slug} className="rounded-lg border border-border px-3 py-1.5">
                {i.name} · {i.statusLabel}
              </span>
            ))}
            {detail.integrations.length > 4 && (
              <Button type="button" variant="link" size="sm" onClick={() => onTab('integrations')}>
                Alle Integrationen
              </Button>
            )}
          </div>
        </MasterPageSection>
      )}

      <details className="rounded-xl border border-border p-4">
        <summary className="cursor-pointer text-sm font-semibold text-muted-foreground">
          Technische Details
        </summary>
        <dl className="mt-3 space-y-2 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Organisations-ID</dt>
            <dd className="font-mono text-xs">{detail.id}</dd>
          </div>
          {detail.shortCode && (
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Kürzel</dt>
              <dd>{detail.shortCode}</dd>
            </div>
          )}
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Erstellt</dt>
            <dd>{formatDashboardObservationDate(detail.createdAt, locale, unavailable)}</dd>
          </div>
          {conn && (
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">DIMO-Fahrzeuge</dt>
              <dd>{conn.dimoLinkedVehicles}</dd>
            </div>
          )}
        </dl>
      </details>
    </div>
  );
}

export function OrganizationDetailView({
  orgId,
  onBack,
  onOpenBillingCenter,
  onNavigateToVehicle,
  onPatchOrganization,
  onRefreshOperationalList,
  iamMutations,
  onNavigateSecurityAccess,
}: OrganizationDetailViewProps) {
  const { t, locale } = useLanguage();
  const relativeUnavailable = '—';
  const { detail, loading, error, refresh } = useOrganizationDetail(orgId);
  const [activeTab, setActiveTab] = useState<OrgDetailTab>(() =>
    (readOrgTabFromUrl() as OrgDetailTab) || 'overview',
  );

  const [vehicles, setVehicles] = useState<OrgVehicleRow[]>([]);
  const [vehiclesLoading, setVehiclesLoading] = useState(false);
  const [vehiclesError, setVehiclesError] = useState<string | null>(null);

  const [billing, setBilling] = useState<BillingOrganizationRow | null>(null);
  const [billingLoading, setBillingLoading] = useState(false);
  const [billingError, setBillingError] = useState<string | null>(null);
  const commercialLoadErrorFallback = t('tenantBilling.overview.loadError');
  const { commercialState, commercialPhase, commercialError, loadCommercial } = useMasterCommercialReadState(
    orgId,
    commercialLoadErrorFallback,
  );

  const [activity, setActivity] = useState<OrgActivityRow[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState<string | null>(null);
  const [activityMode, setActivityMode] = useState<'operational' | 'audit'>('operational');


  const [settingsName, setSettingsName] = useState('');
  const [settingsCity, setSettingsCity] = useState('');
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [lifecycleBusy, setLifecycleBusy] = useState(false);

  const changeTab = useCallback((tab: OrgDetailTab) => {
    setActiveTab(tab);
    writeOrgTabToUrl(tab);
  }, []);

  useEffect(() => {
    const onPop = () => setActiveTab((readOrgTabFromUrl() as OrgDetailTab) || 'overview');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    if (detail) {
      setSettingsName(detail.companyName);
      setSettingsCity(detail.city);
    }
  }, [detail]);

  useEffect(() => {
    if (activeTab !== 'vehicles') return;
    setVehiclesLoading(true);
    setVehiclesError(null);
    api.vehicles
      .listByOrg(orgId, { limit: 100 })
      .then((res: { data?: OrgVehicleRow[] }) => setVehicles(res.data ?? []))
      .catch((e: unknown) =>
        setVehiclesError(e instanceof Error ? e.message : 'Fahrzeuge konnten nicht geladen werden'),
      )
      .finally(() => setVehiclesLoading(false));
  }, [activeTab, orgId]);

  useEffect(() => {
    if (activeTab !== 'billing') return;
    setBillingLoading(true);
    setBillingError(null);
    api.billing
      .organizations()
      .then((rows: BillingOrganizationRow[]) => {
        const row = rows.find((r) => r.organization.id === orgId) ?? null;
        setBilling(row);
      })
      .catch((e) =>
        setBillingError(e?.message ?? t('tenantBilling.overview.loadError')),
      )
      .finally(() => setBillingLoading(false));
  }, [activeTab, orgId, t]);

  useEffect(() => {
    if (activeTab !== 'activity') return;
    setActivityLoading(true);
    setActivityError(null);
    const entity = activityMode === 'audit' ? 'ADMIN_OPERATION' : undefined;
    api.admin
      .activityLog({ organizationId: orgId, limit: 50, entity })
      .then((res) => setActivity(res.data ?? []))
      .catch((e) => setActivityError(e?.message ?? 'Aktivität konnte nicht geladen werden'))
      .finally(() => setActivityLoading(false));
  }, [activeTab, orgId, activityMode]);

  const vehicleColumns: DataTableColumn<OrgVehicleRow>[] = [
    {
      key: 'vehicle',
      header: 'Fahrzeug',
      cell: (v) => (
        <div>
          <p className="text-sm font-semibold">{v.vehicleName ?? v.name}</p>
          <p className="text-xs font-mono text-muted-foreground">{v.licensePlate ?? v.vin}</p>
        </div>
      ),
    },
    {
      key: 'signal',
      header: 'Konnektivität',
      cell: (v) => {
        const os = v.onlineStatus ?? 'OFFLINE';
        return (
          <div className="flex items-center gap-1.5">
            <StatusDot tone={onlineSignalTone(os)} />
            <span className="text-xs">{os}</span>
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Betrieb',
      cell: (v) =>
        v.status ? (
          <StatusChip tone={fleetVehicleStatusTone(v.status)} className="!text-xs">{v.status}</StatusChip>
        ) : (
          '—'
        ),
    },
    {
      key: 'health',
      header: 'Gesundheit',
      cell: (v) =>
        v.health ? <HealthStatusChip state={v.health} label={v.health} className="!text-xs" /> : '—',
    },
  ];

  if (loading && !detail) {
    return <MasterLoadingState variant="card" count={3} />;
  }
  if (error && !detail) {
    return <MasterErrorState title="Organisation" error={error} onRetry={() => void refresh()} />;
  }
  if (!detail) return null;

  const headerLifecycle = buildLifecycleDomainDisplay({
    t,
    commercialPhase,
    commercialError,
    commercialState,
    operationalStatus: detail.subscriptionStatus,
    operationalLabel: detail.subscriptionStatusLabel,
  });

  const billingOperationalStatus = billing?.subscription?.status ?? detail.subscriptionStatus;
  const billingOperationalLabel =
    billing?.subscription?.status != null
      ? masterCommercialDomainStatusLabel(t, billing.subscription.status)
      : detail.subscriptionStatusLabel;

  const billingLifecycle = buildLifecycleDomainDisplay({
    t,
    commercialPhase,
    commercialError,
    commercialState,
    operationalStatus: billingOperationalStatus,
    operationalLabel: billingOperationalLabel,
  });

  const tabs = ORG_DETAIL_TABS;

  return (
    <>
      <MasterPageHeader
        variant="context"
        title={detail.companyName}
        description={`${detail.businessTypeLabel} · ${detail.city}, ${detail.country} · Kunde seit ${formatDashboardObservationDate(detail.createdAt, locale, relativeUnavailable)}`}
        icon={<Building2 className="w-4 h-4" />}
        back={{ onBack, label: 'Zurück zu Organisationen' }}
        status={(
          <>
            <StatusChip tone={orgStatusTone(detail.orgStatus)}>{detail.orgStatusLabel}</StatusChip>
            <StatusChip
              tone={subscriptionStatusTone(headerLifecycle.statusCode)}
              title={headerLifecycle.commercialFetchError ?? undefined}
            >
              {headerLifecycle.label}
            </StatusChip>
            {detail.attention.severity !== 'none' && (
              <StatusChip tone={attentionSeverityTone(detail.attention.severity)}>
                <AlertTriangle className="w-3 h-3 mr-1" />
                {detail.attention.reasonCount}
              </StatusChip>
            )}
          </>
        )}
        actions={(
          <div className="flex flex-wrap gap-2">
            {onOpenBillingCenter && (
              <Button type="button" size="sm" onClick={() => onOpenBillingCenter(orgId)}>
                Abrechnung öffnen
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void Promise.all([refresh(), loadCommercial()])}
              aria-label="Aktualisieren"
            >
              <RefreshCw className="w-4 h-4" />
            </Button>
          </div>
        )}
        tabs={tabs}
        activeTabId={activeTab}
        onTabChange={(id) => changeTab(id as OrgDetailTab)}
        tabsAriaLabel="Organisation"
        tabsTestIdPrefix="org-detail"
      />

      {activeTab === 'overview' && <OverviewTab detail={detail} onTab={changeTab} />}

      {activeTab === 'users' && (
        <MasterOrganizationIamTab
          orgId={orgId}
          iamMutations={iamMutations}
          onNavigateSecurityAccess={onNavigateSecurityAccess}
        />
      )}

      {activeTab === 'vehicles' && (
        <MasterPageSection>
          {detail.connectivity && (
            <p className="text-sm text-muted-foreground mb-3">
              {detail.billableVehicleCount} Fahrzeuge · {detail.connectedVehicleCount} verbunden · Live{' '}
              {detail.connectivity.freshness.live} · Standby {detail.connectivity.freshness.standby} · Offline{' '}
              {detail.connectivity.freshness.offline + detail.connectivity.freshness.no_signal}
            </p>
          )}
          {vehiclesLoading && <MasterLoadingState variant="table" />}
          {vehiclesError && <MasterErrorState title="Fahrzeuge" error={vehiclesError} />}
          {!vehiclesLoading && !vehiclesError && (
            <DataTable
              columns={vehicleColumns}
              rows={vehicles}
              getRowKey={(v) => v.id}
              dense
              empty="Keine Fahrzeuge"
              onRowClick={onNavigateToVehicle ? (v) => onNavigateToVehicle(v.id) : undefined}
            />
          )}
        </MasterPageSection>
      )}

      {activeTab === 'products' && (
        <OrganizationProductsTab orgId={orgId} />
      )}

      {activeTab === 'billing' && (
        <MasterPageSection title="Abrechnung">
          {billingLoading && <MasterLoadingState variant="card" />}
          {billingError && <MasterErrorState title="Abrechnung" error={billingError} />}
          {!billingLoading && !billingError && billing && (
            <div className="space-y-4 surface-premium p-5">
              {billingLifecycle.commercialFetchError ? (
                <p className="text-sm text-[color:var(--status-warning)]">{billingLifecycle.commercialFetchError}</p>
              ) : null}
              <div className="grid sm:grid-cols-2 gap-4 text-sm">
                <div><span className="text-muted-foreground">Tarif</span><p className="font-semibold">{billing.tariffLabel ?? '—'}</p></div>
                <div>
                  <span className="text-muted-foreground">{t('tenantBilling.overview.contractStatus')}</span>
                  <p className="font-semibold">{billingLifecycle.label}</p>
                </div>
                <div><span className="text-muted-foreground">Zahlungsmethode</span><p className="font-semibold">{billing.paymentMethodStatus}</p></div>
                <div><span className="text-muted-foreground">Stripe-Sync</span><p className="font-semibold">{billing.syncStatus}</p></div>
                <div><span className="text-muted-foreground">Offener Betrag</span><p className="font-semibold">€{(billing.openAmountCents / 100).toFixed(2)}</p></div>
                <div><span className="text-muted-foreground">Fahrzeuge</span><p className="font-semibold">{billing.connectedVehicleCount}/{billing.billableVehicleCount}</p></div>
              </div>
              {billing.warnings.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {billing.warnings.map((w) => (
                    <StatusChip key={w} tone="warning" className="!text-xs">{attentionReasonLabel(w)}</StatusChip>
                  ))}
                </div>
              )}
              <details>
                <summary className="text-xs text-muted-foreground cursor-pointer">Stripe-Referenzen</summary>
                <p className="text-xs font-mono mt-2">Customer: {maskId(billing.subscription?.stripeCustomerId)}</p>
                <p className="text-xs font-mono">Subscription: {maskId(billing.subscription?.stripeSubscriptionId)}</p>
              </details>
              {onOpenBillingCenter && (
                <Button type="button" onClick={() => onOpenBillingCenter(orgId)} className="gap-2">
                  <ExternalLink className="w-4 h-4" />
                  Abrechnung im Control Center öffnen
                </Button>
              )}
            </div>
          )}
          {!billingLoading && !billingError && !billing && (
            <EmptyState title="Keine Abrechnungsdaten" description="Für diese Organisation liegen keine Billing-Daten vor." />
          )}
        </MasterPageSection>
      )}

      {activeTab === 'integrations' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {detail.integrations.length === 0 ? (
            <EmptyState title="Keine Integrationen" description="Für diese Organisation sind keine Integrationen registriert." />
          ) : (
            detail.integrations.map((i) => (
              <div key={i.slug} className="surface-premium p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold">{i.name}</h3>
                  <StatusChip
                    tone={i.status === 'ERROR' ? 'critical' : i.status === 'ACTIVE' ? 'success' : 'neutral'}
                    className="!text-xs"
                  >
                    {i.statusLabel}
                  </StatusChip>
                </div>
                <p className="text-sm text-muted-foreground">
                  Letzte Synchronisation:{' '}
                  {formatDashboardRelativeSince(i.lastSyncAt, locale, relativeUnavailable, relativeUnavailable)}
                </p>
                {i.errorMessage && (
                  <p className="text-sm text-[color:var(--status-critical)]">{i.errorMessage}</p>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'activity' && (
        <MasterPageSection>
          <div className="flex gap-2 mb-3">
            <Button
              type="button"
              size="sm"
              variant={activityMode === 'operational' ? 'default' : 'outline'}
              onClick={() => setActivityMode('operational')}
            >
              Aktivität
            </Button>
            <Button
              type="button"
              size="sm"
              variant={activityMode === 'audit' ? 'default' : 'outline'}
              onClick={() => setActivityMode('audit')}
            >
              Master-Audit
            </Button>
          </div>
          {activityLoading && <MasterLoadingState variant="rows" count={5} />}
          {activityError && <MasterErrorState title="Aktivität" error={activityError} />}
          {!activityLoading && !activityError && (
            <div className="space-y-2">
              {activity.length === 0 ? (
                <EmptyState compact title="Keine Einträge" />
              ) : (
                activity.map((row) => (
                  <div key={row.id} className="rounded-lg border border-border px-3 py-2 text-sm">
                    <div className="flex justify-between gap-2">
                      <span className="font-medium">{row.action}</span>
                      <span className="text-muted-foreground text-xs">
                        {formatDashboardRelativeSince(
                          row.createdAt,
                          locale,
                          relativeUnavailable,
                          relativeUnavailable,
                        )}
                      </span>
                    </div>
                    <p className="text-muted-foreground text-xs mt-1">
                      {row.userName ?? 'System'} · {row.entity}
                      {row.description ? ` · ${row.description}` : ''}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}
        </MasterPageSection>
      )}

      {activeTab === 'settings' && detail && (
        <div className="space-y-6 max-w-xl">
          <OrganizationLifecycleSettings
            orgId={orgId}
            orgStatus={detail.orgStatus}
            orgStatusLabel={detail.orgStatusLabel}
            disabled={settingsSaving || lifecycleBusy}
            onStatusChange={async (nextStatus) => {
              setLifecycleBusy(true);
              try {
                await onPatchOrganization(
                  orgId,
                  { status: nextStatus },
                  async () => {
                    await refresh();
                    if (onRefreshOperationalList) await onRefreshOperationalList();
                  },
                );
              } finally {
                setLifecycleBusy(false);
              }
            }}
          />

          <MasterPageSection title="Metadaten">
            <div className="space-y-3">
              <div>
                <label className="text-sm font-semibold">Firmenname</label>
                <input
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-muted text-sm"
                  value={settingsName}
                  onChange={(e) => setSettingsName(e.target.value)}
                />
              </div>
              <div>
                <label className="text-sm font-semibold">Stadt</label>
                <input
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-muted text-sm"
                  value={settingsCity}
                  onChange={(e) => setSettingsCity(e.target.value)}
                />
              </div>
              <Button
                type="button"
                disabled={settingsSaving || lifecycleBusy}
                onClick={async () => {
                  setSettingsSaving(true);
                  try {
                    await onPatchOrganization(
                      orgId,
                      { companyName: settingsName, city: settingsCity },
                      async () => {
                        await refresh();
                        if (onRefreshOperationalList) await onRefreshOperationalList();
                      },
                    );
                  } catch (e) {
                    toast.error(getErrorMessage(e, t('master.organizations.update.failed')));
                  } finally {
                    setSettingsSaving(false);
                  }
                }}
              >
                Speichern
              </Button>
            </div>
          </MasterPageSection>

          <section className="rounded-xl border border-border p-5 space-y-2">
            <SectionHeader title={t('master.organizations.offboarding.title')} />
            <p className="text-sm text-muted-foreground">{t('master.organizations.offboarding.body')}</p>
          </section>
        </div>
      )}
    </>
  );
}
