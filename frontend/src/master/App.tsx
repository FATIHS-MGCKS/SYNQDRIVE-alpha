import { useState, useEffect, useCallback, useRef } from 'react';
import { useAppTheme } from '../context/AppThemeContext';
import { Sidebar, type MasterView } from './components/Sidebar';
import { MasterGlobalChrome } from './components/MasterGlobalChrome';
import { MasterDashboardView } from './components/MasterDashboardView';
import { OrganizationsView } from './components/OrganizationsView';
import { OrganizationDetailView } from './components/OrganizationDetailView';
import { ConnectedVehiclesHub } from './connected-vehicles/ConnectedVehiclesHub';
import { PhysicalDeviceInventoryHub } from './physical-device-inventory/PhysicalDeviceInventoryHub';
import { BillingControlCenter } from './components/billing/BillingControlCenter';
import { pushMasterBillingNavigation } from './components/billing/master-billing-navigation';
import { SupportView } from './components/SupportView';
import { PlatformIntegrationsHub } from './platform-integrations/PlatformIntegrationsHub';
import { migratePlatformIntegrationsParams } from './platform-integrations/platform-integrations-url';
import { ProspectsView } from './components/ProspectsView';
import { PartsAccessoriesAdminView } from './components/PartsAccessoriesAdminView';
import { InsurancesAdminView } from './components/InsurancesAdminView';
import { VoiceAssistantAdminView } from './components/VoiceAssistantAdminView';
import { ArchitekturView } from './components/ArchitekturView';
import { ChangesView } from './components/ChangesView';
import BatteryV2ShadowInspectionView from './battery-v2-shadow-inspection/BatteryV2ShadowInspectionView';
import HvBatteryInspectionView from './battery-v2-hv-inspection/HvBatteryInspectionView';
import { VsiMasterIntelligenceView } from './intelligence/VsiMasterIntelligenceView';
import { ApdsMasterIntelligenceView } from './intelligence/ApdsMasterIntelligenceView';
import TireCalibrationCenterView from './tire-v3-calibration-center/TireCalibrationCenterView';
import { HighMobilityDataView } from './components/HighMobilityDataView';
import { PlatformOpsHub } from './platform-ops/PlatformOpsHub';
import { migratePlatformHealthParams, syncPlatformOpsUrl } from './platform-ops/platform-ops-url';
import { SecurityAccessHub } from './security-access/SecurityAccessHub';
import { migrateSecurityAccessParams, syncSecurityAccessUrl } from './security-access/security-access-url';
import {
  normalizeMasterNavLocation,
  pushMasterNavState,
  readInitialMasterNavLocation,
} from './navigation/master-nav-url';
import { isBillingOnlyMasterUser } from './navigation/master-nav-permissions';
import { applyMasterDrilldownUrl } from './navigation/master-drilldown';
import {
  pushMasterIntelligenceUrl,
  emptyIntelligenceContext,
  parseMasterIntelligenceContext,
} from './intelligence/master-intelligence-url';
import { normalizeContextForIntelligenceView } from './intelligence/master-intelligence-context-hygiene.util';
import type { MasterNavLocationState } from './navigation/master-nav.types';
import { Toaster, toast } from 'sonner';
import { onMfaStepUpDialogCancelled } from '../lib/mfa-step-up-admission';
import { runMasterMfaStepUpSuccessRetries } from './master-mfa-step-up-orchestration';
import {
  bindMasterStepUpRetryOwnerFromStepUpAction,
  clearMasterStepUpRetryOwner,
  getMasterStepUpRetryOwner,
} from './master-step-up-retry-scope';
import type { Organization } from './data/platform-data';
import { api, getErrorMessage } from '../lib/api';
import { useLanguage } from '../i18n/LanguageContext';
import { OrganizationsOperationalRefreshProvider, useOrganizationsOperationalRefresh } from './organizations/organizations-operational-refresh';
import { useMasterOrganizationPatch } from './organizations/useMasterOrganizationPatch';
import { useMasterOrganizationIamMutations } from './organizations/useMasterOrganizationIamMutations';
import { useMasterIdentityPrivilegedMutations } from './security-access/useMasterIdentityPrivilegedMutations';
import { classifyMasterOrgPatchError } from './organizations/master-organization-patch';
import { classifyCreateOrgRefreshOutcome } from './organizations/organizations-operational-create-outcome';
import { MasterAdminShell, PageContainer } from './shell';
import { MasterMfaGate } from './components/MasterMfaGate';
import { MfaStepUpDialog } from '../components/mfa/MfaStepUpDialog';
import { ProductManagementView } from './components/organization-products/ProductManagementView';
import { CoreAppServiceClientsHub } from './core-app-service-clients/CoreAppServiceClientsHub';

function mapApiOrg(o: any): Organization {
  return {
    id: o.id,
    company_name: o.company_name ?? o.companyName ?? '',
    business_type: o.business_type ?? o.businessType ?? 'Other',
    city: o.city ?? '',
    country: o.country ?? '',
    fleet_size: o.fleet_size ?? o.vehicles?.length ?? 0,
    created_at: o.created_at ?? o.createdAt ?? '',
    status: (o.status ?? 'Active') as any,
    plan: (o.plan ?? 'Starter') as any,
    mrr: o.mrr ?? 0,
    users: o.users ?? 0,
    contactEmail: o.contactEmail ?? o.email ?? '',
    lastActive: o.lastActive ?? '',
    products: o.products ?? [],
    integrations: o.integrations ?? [],
    invoices: o.invoices ?? [],
  };
}

const BUSINESS_TYPE_LABEL_TO_ENUM: Record<string, string> = {
  'Car Rental': 'RENTAL', 'Fleet Management': 'FLEET', 'Car Sharing': 'RENTAL',
  'Taxi Service': 'TAXI', 'Logistics': 'LOGISTICS', 'Mobility Services': 'OTHER',
  Rental: 'RENTAL', Fleet: 'FLEET', Taxi: 'TAXI', Other: 'OTHER',
};
const STATUS_LABEL_TO_ENUM: Record<string, string> = {
  Active: 'ACTIVE', Trial: 'PENDING', Suspended: 'SUSPENDED', Churned: 'ARCHIVED',
};

const SIDEBAR_COLLAPSED_KEY = 'synqdrive-master-sidebar-collapsed';

const ARCH_CATEGORIES = new Set([
  'overview', 'signals', 'workers', 'health', 'trips', 'connectivity', 'frontend', 'modules', 'integrations',
]);

function readSidebarCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1';
}

function parseArchCategory(value: string | null | undefined): string | undefined {
  if (!value || !ARCH_CATEGORIES.has(value)) return undefined;
  return value;
}

function parseHmTab(value: string | null | undefined): 'vehicles' | 'eligibility' | 'streaming' | undefined {
  if (value === 'vehicles' || value === 'eligibility' || value === 'streaming') return value;
  return undefined;
}

function MasterAppInner() {
  const { isDarkMode } = useAppTheme();
  const { t } = useLanguage();
  const { refreshOperationalList } = useOrganizationsOperationalRefresh();
  const {
    patchOrganization,
    retryPendingAfterStepUp,
    clearPending,
    hasPending: orgPatchHasPending,
  } = useMasterOrganizationPatch();
  const iamMutations = useMasterOrganizationIamMutations();
  const identityMutations = useMasterIdentityPrivilegedMutations();
  const initialNav = readInitialMasterNavLocation();
  const [currentView, setCurrentView] = useState<MasterView>(initialNav.view);
  const [settingsTab, setSettingsTab] = useState<string>(initialNav.settingsTab ?? 'general');
  const [archCategory, setArchCategory] = useState<string | undefined>(parseArchCategory(initialNav.archCategory));
  const [hmTab, setHmTab] = useState<'vehicles' | 'eligibility' | 'streaming' | undefined>(parseHmTab(initialNav.hmTab));
  const [billingFocusOrgId, setBillingFocusOrgId] = useState<string | null>(null);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(readSidebarCollapsed);

  // Centralized data state - empty by default, loaded from API
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [stepUpOpen, setStepUpOpen] = useState(false);
  const [stepUpAction, setStepUpAction] = useState<string | undefined>();
  const skipMfaCancelCleanupRef = useRef(false);

  useEffect(() => {
    const onStepUp = (event: Event) => {
      const detail = (event as CustomEvent<{ action?: string }>).detail;
      bindMasterStepUpRetryOwnerFromStepUpAction(detail?.action);
      setStepUpAction(detail?.action);
      setStepUpOpen(true);
      toast.message('2FA-Bestätigung erforderlich', {
        description: 'Bitte bestätigen Sie die Aktion mit Ihrem Authenticator-Code.',
      });
    };
    const onOriginInvalidate = () => {
      setStepUpOpen(false);
      onMfaStepUpDialogCancelled();
      // Emitting surfaces scope pending/origin cleanup; preserve cross-domain and ambiguous state here.
      window.dispatchEvent(new CustomEvent('synqdrive:step-up-settled'));
    };
    window.addEventListener('synqdrive:step-up-required', onStepUp);
    window.addEventListener('synqdrive:step-up-origin-invalidated', onOriginInvalidate);
    return () => {
      window.removeEventListener('synqdrive:step-up-required', onStepUp);
      window.removeEventListener('synqdrive:step-up-origin-invalidated', onOriginInvalidate);
    };
  }, [clearPending, iamMutations, identityMutations]);

  useEffect(() => {
    const load = async () => {
      try {
        const orgRes = await api.organizations.list().catch(() => ({ data: [], meta: { total: 0 } }));
        setOrganizations((orgRes.data || []).map(mapApiOrg));
      } catch (e) {
        console.error('Failed to load data:', e);
      }
    };
    load();
  }, []);


  const [detailOrgId, setDetailOrgId] = useState<string | null>(initialNav.orgId ?? null);

  const navigateMaster = useCallback(
    (
      view: MasterView,
      opts?: {
        settingsTab?: string;
        orgId?: string | null;
        orgTab?: string | null;
        replace?: boolean;
        keepOrg?: boolean;
      },
    ) => {
      if (view === 'vsi-intelligence' || view === 'apds-intelligence') {
        setCurrentView(view);
        pushMasterIntelligenceUrl(view, emptyIntelligenceContext(), { replace: opts?.replace });
        return;
      }
      const next: MasterNavLocationState = {
        view,
        settingsTab: opts?.settingsTab ?? (view === 'settings' ? settingsTab : undefined),
        orgId: opts?.orgId ?? (opts?.keepOrg ? detailOrgId ?? undefined : undefined),
        orgTab: opts?.orgTab,
        archCategory: view === 'architektur' ? archCategory : undefined,
        hmTab: view === 'high-mobility' ? hmTab : undefined,
      };
      if (!opts?.keepOrg && view !== 'organizations') {
        setDetailOrgId(null);
      }
      if (opts?.orgId !== undefined) {
        setDetailOrgId(opts.orgId);
      }
      setCurrentView(view);
      if (opts?.settingsTab) setSettingsTab(opts.settingsTab);
      pushMasterNavState(next, opts?.replace);
    },
    [archCategory, hmTab, detailOrgId, settingsTab],
  );

  useEffect(() => {
    let migrated = migratePlatformHealthParams(window.location.search);
    migrated = migrateSecurityAccessParams(migrated);
    migrated = migratePlatformIntegrationsParams(migrated);
    if (migrated !== window.location.search) {
      window.history.replaceState(null, '', `${window.location.pathname}${migrated}`);
    }
    const normalized = normalizeMasterNavLocation(
      migrated !== window.location.search ? migrated : window.location.search,
    );
    setCurrentView(normalized.view);
    if (normalized.settingsTab) setSettingsTab(normalized.settingsTab);
    setArchCategory(parseArchCategory(normalized.archCategory));
    setHmTab(parseHmTab(normalized.hmTab));
    const search =
      migrated !== window.location.search ? migrated : window.location.search;
    if (normalized.view === 'vsi-intelligence' || normalized.view === 'apds-intelligence') {
      const intelligenceContext = normalizeContextForIntelligenceView(
        normalized.view,
        parseMasterIntelligenceContext(search),
      );
      pushMasterIntelligenceUrl(normalized.view, intelligenceContext, { replace: true });
    } else {
      pushMasterNavState(normalized, true, search);
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const loc = normalizeMasterNavLocation(window.location.search);
      setCurrentView(loc.view);
      if (loc.settingsTab) setSettingsTab(loc.settingsTab);
      setArchCategory(parseArchCategory(loc.archCategory));
      setHmTab(parseHmTab(loc.hmTab));
      setDetailOrgId(loc.orgId ?? null);
      if (loc.view !== 'organizations' || !loc.orgId) {
        if (loc.view !== 'organizations') setDetailOrgId(null);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const orgId = new URLSearchParams(window.location.search).get('orgId');
    if (currentView === 'organizations') {
      setDetailOrgId(orgId);
    }
  }, [currentView]);

  const handleToggleSidebarCollapse = useCallback(() => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? '1' : '0');
      return next;
    });
  }, []);

  const handleMasterNavigate = useCallback(
    (view: MasterView, opts?: { settingsTab?: string; replace?: boolean }) => {
      navigateMaster(view, { settingsTab: opts?.settingsTab, replace: opts?.replace, keepOrg: false });
    },
    [navigateMaster],
  );

  useEffect(() => {
    if (currentView === 'settings' && settingsTab === 'monitoring') {
      handleMasterNavigate('platform-ops', { replace: true });
      syncPlatformOpsUrl({ section: 'diagnostics', diagnosticsTab: 'alerts' }, { replace: true });
    }
  }, [currentView, settingsTab, handleMasterNavigate]);

  useEffect(() => {
    if (!isBillingOnlyMasterUser()) return;
    const allowed = new Set<MasterView>(['dashboard', 'billing']);
    if (!allowed.has(currentView)) {
      handleMasterNavigate('dashboard', { replace: true });
    }
  }, [currentView, handleMasterNavigate]);

  const reloadFromApi = async () => {
    try {
      const orgRes = await api.organizations.list().catch(() => ({ data: [], meta: { total: 0 } }));
      setOrganizations((orgRes.data || []).map(mapApiOrg));
    } catch { /* keep current state */ }
  };

  // ============ ORGANIZATION CRUD ============
  const handleAddOrg = async (
    payload: {
      companyName: string;
      shortCode?: string;
      businessType: string;
      city?: string;
      country?: string;
      email?: string;
      status?: string;
    },
    adminData?: { name: string; email: string; password: string } | null,
  ) => {
    try {
      await api.organizations.create({
        companyName: payload.companyName,
        shortCode: payload.shortCode,
        businessType: payload.businessType,
        email: payload.email,
        city: payload.city,
        country: payload.country,
        status: payload.status ?? 'PENDING',
        ...(adminData ? { initialAdmin: adminData } : {}),
      });

      let refreshError: string | null = null;
      try {
        await refreshOperationalList();
      } catch (refreshErr) {
        refreshError = getErrorMessage(refreshErr);
      }
      void reloadFromApi().catch(() => undefined);

      const adminSuffix = adminData ? t('master.organizations.create.successWithAdmin') : '';
      const refreshOutcome = classifyCreateOrgRefreshOutcome(refreshError);
      if (refreshOutcome === 'partial') {
        toast.warning(
          t('master.organizations.create.successRefreshFailed', {
            error: refreshError ?? '',
          }),
        );
      }
      toast.success(
        t('master.organizations.create.success', {
          name: payload.companyName,
          adminSuffix,
        }),
      );
    } catch (e: unknown) {
      toast.error(getErrorMessage(e, t('master.organizations.create.failed')));
      throw e;
    }
  };

  const handlePatchOrganization = async (
    orgId: string,
    data: Record<string, unknown>,
    onSuccess?: () => void | Promise<void>,
  ) => {
    try {
      await patchOrganization(orgId, data, {
        onSuccess: async () => {
          await refreshOperationalList().catch(() => undefined);
          void reloadFromApi().catch(() => undefined);
          if (onSuccess) await onSuccess();
          toast.success(t('master.organizations.update.success'));
        },
      });
    } catch (e: unknown) {
      if (classifyMasterOrgPatchError(e).enrollmentRequired) {
        toast.error(t('master.organizations.mfa.enrollmentRequired'));
      }
      throw e;
    }
  };

  const selectedOrgId = detailOrgId;

  return (
    <MasterAdminShell
      sidebar={(
      <Sidebar
        isDarkMode={isDarkMode}
        currentView={currentView}
        settingsTab={settingsTab}
        selectedOrgId={detailOrgId}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={handleToggleSidebarCollapse}
        onNavigate={handleMasterNavigate}
        onOpenOwnSecurity={() => {
          handleMasterNavigate('security-access');
          syncSecurityAccessUrl({ section: 'own-security', ownSecurityTab: 'mfa' });
        }}
      />
      )}
      overlays={(
        <>
          <Toaster position="top-right" richColors closeButton theme={isDarkMode ? 'dark' : 'light'} />
          <MfaStepUpDialog
            open={stepUpOpen}
            action={stepUpAction}
            onClose={() => {
              setStepUpOpen(false);
              if (skipMfaCancelCleanupRef.current) {
                skipMfaCancelCleanupRef.current = false;
                window.dispatchEvent(new CustomEvent('synqdrive:step-up-settled'));
                return;
              }
              onMfaStepUpDialogCancelled();
              const cancelOwner = getMasterStepUpRetryOwner();
              if (cancelOwner === 'org-patch') {
                clearPending();
                clearMasterStepUpRetryOwner();
              } else if (cancelOwner === 'org-iam') {
                iamMutations.clearPending();
                clearMasterStepUpRetryOwner();
              } else if (cancelOwner === 'identity') {
                if (identityMutations.getPendingRetentionKind() === 'STEP_UP') {
                  identityMutations.clearPending();
                }
                clearMasterStepUpRetryOwner();
              }
              window.dispatchEvent(new CustomEvent('synqdrive:step-up-settled'));
            }}
            onSuccess={() => {
              skipMfaCancelCleanupRef.current = true;
              void (async () => {
                const retryErrors: string[] = [];
                const wrapRetry = async (runner: () => Promise<boolean>) => {
                  try {
                    return await runner();
                  } catch (e: unknown) {
                    retryErrors.push(getErrorMessage(e));
                    return false;
                  }
                };
                const { retriedOrg, retriedIam, retriedIdentity } = await runMasterMfaStepUpSuccessRetries({
                  retryOrg: () => wrapRetry(retryPendingAfterStepUp),
                  retryIam: () => wrapRetry(() => iamMutations.retryPendingAfterStepUp()),
                  retryIdentity: () => wrapRetry(() => identityMutations.retryPendingAfterStepUp()),
                  orgHasPending: orgPatchHasPending,
                  iamHasPending: () => iamMutations.hasPending(),
                  identityHasPending: () => identityMutations.hasPending(),
                });
                const ownerAfterRetry = getMasterStepUpRetryOwner();
                if (retriedOrg && ownerAfterRetry === 'org-patch') clearMasterStepUpRetryOwner();
                else if (retriedIam && ownerAfterRetry === 'org-iam') clearMasterStepUpRetryOwner();
                else if (retriedIdentity && ownerAfterRetry === 'identity') clearMasterStepUpRetryOwner();
                if (retryErrors.length > 0) {
                  toast.error(
                    t('master.organizations.mfa.retryFailed', {
                      error: retryErrors[0],
                    }),
                  );
                } else if (retriedOrg || retriedIam || retriedIdentity) {
                  toast.success(t('master.organizations.mfa.stepUpSuccessRetry'));
                } else {
                  toast.success(t('master.organizations.mfa.stepUpSuccessManual'));
                }
                {
                  skipMfaCancelCleanupRef.current = false;
                  setStepUpOpen(false);
                  window.dispatchEvent(new CustomEvent('synqdrive:step-up-settled'));
                }
              })();
            }}
          />
        </>
      )}
    >
      <MasterMfaGate>
        <MasterGlobalChrome onOpenSettings={() => handleMasterNavigate('platform-integrations')} />

        {currentView === 'dashboard' && (
          <PageContainer variant="wide">
            <MasterDashboardView onViewChange={(view) => { handleMasterNavigate(view); }} />
          </PageContainer>
        )}

        {currentView === 'organizations' && !selectedOrgId && (
          <PageContainer variant="standard">
            <OrganizationsView
              onSelectOrg={(orgId) => {
                pushMasterNavState({ view: 'organizations', orgId });
              }}
              onAddOrg={handleAddOrg}
            />
          </PageContainer>
        )}
        {currentView === 'organizations' && selectedOrgId && (
          <PageContainer variant="standard">
            <OrganizationDetailView
              orgId={selectedOrgId}
              onBack={() => {
                pushMasterNavState({ view: 'organizations' });
              }}
              onPatchOrganization={handlePatchOrganization}
              onRefreshOperationalList={refreshOperationalList}
              iamMutations={iamMutations}
              onNavigateSecurityAccess={(nav) => {
                navigateMaster('security-access', { orgId: selectedOrgId, keepOrg: true });
                syncSecurityAccessUrl({
                  section: nav.section,
                  organizationId: selectedOrgId,
                  userId: nav.userId ?? null,
                  roleId: nav.roleId ?? null,
                  roleScope: nav.section === 'roles' ? 'organization' : null,
                });
              }}
              onOpenBillingCenter={(orgId) => {
                setBillingFocusOrgId(orgId);
                navigateMaster('billing');
                const nextSearch = `?view=billing&masterBilling=subscriptions&subscriptionId=${encodeURIComponent(orgId)}`;
                window.history.pushState(null, '', `${window.location.pathname}${nextSearch}`);
              }}
              onNavigateToVehicle={(vehicleId) => {
                pushMasterNavState({ view: 'vehicles' });
                window.history.replaceState(
                  null,
                  '',
                  `${window.location.pathname}?view=vehicles&cvSection=vehicles&vehicleId=${encodeURIComponent(vehicleId)}`,
                );
              }}
            />
          </PageContainer>
        )}

        {currentView === 'security-access' && (
          <PageContainer variant="wide">
            <SecurityAccessHub
              identityMutations={identityMutations}
              onOpenOrganization={(orgId) => {
                setDetailOrgId(orgId);
                pushMasterNavState({ view: 'organizations', orgId });
              }}
            />
          </PageContainer>
        )}

        {currentView === 'vehicles' && (
          <PageContainer variant="wide">
            <ConnectedVehiclesHub
              organizations={organizations}
              onOpenOrganization={(orgId) => {
                setDetailOrgId(orgId);
                pushMasterNavState({ view: 'organizations', orgId });
              }}
              onOpenPlatformHealth={() => handleMasterNavigate('platform-ops')}
            />
          </PageContainer>
        )}

        {currentView === 'device-inventory' && (
          <PageContainer variant="wide">
            <PhysicalDeviceInventoryHub organizations={organizations} />
          </PageContainer>
        )}

        {currentView === 'product-management' && (
          <ProductManagementView
            onOpenOrgProducts={(orgId) => {
              navigateMaster('organizations', { orgId, orgTab: 'products' });
            }}
            onOpenBilling={(input) => {
              setBillingFocusOrgId(input.orgId ?? null);
              setCurrentView('billing');
              pushMasterNavState({ view: 'billing', orgId: input.orgId ?? undefined });
              pushMasterBillingNavigation({
                orgId: input.orgId ?? null,
                section: input.section,
                subTab: input.subTab,
                pricingProductKey: input.pricingProductKey ?? null,
                replace: true,
              });
            }}
          />
        )}

        {currentView === 'service-client-management' && (
          <PageContainer variant="wide">
            <CoreAppServiceClientsHub />
          </PageContainer>
        )}

        {currentView === 'billing' && (
          <PageContainer variant="wide">
            <BillingControlCenter
              initialOrgId={billingFocusOrgId}
              onInitialOrgConsumed={() => setBillingFocusOrgId(null)}
              onOpenOrganization={(orgId) => {
                setDetailOrgId(orgId);
                pushMasterNavState({ view: 'organizations', orgId });
              }}
            />
          </PageContainer>
        )}

        {currentView === 'platform-ops' && (
          <PageContainer variant="wide">
            <PlatformOpsHub
              onNavigateView={(view, params) => {
                const resolved = applyMasterDrilldownUrl(view, params);
                handleMasterNavigate(resolved);
              }}
              onOpenOrganization={(orgId) => {
                setDetailOrgId(orgId);
                pushMasterNavState({ view: 'organizations', orgId });
              }}
            />
          </PageContainer>
        )}

        {currentView === 'support' && (
          <PageContainer variant="full">
            <SupportView
              organizations={organizations.map((o) => ({ id: o.id, name: o.company_name }))}
              onNavigateToOrg={(orgId) => {
                setDetailOrgId(orgId);
                pushMasterNavState({ view: 'organizations', orgId });
              }}
            />
          </PageContainer>
        )}

        {currentView === 'platform-integrations' && (
          <PageContainer variant="wide">
            <PlatformIntegrationsHub
              onNavigateView={(view, params) => {
                const resolved = applyMasterDrilldownUrl(view, params);
                handleMasterNavigate(resolved);
              }}
            />
          </PageContainer>
        )}

        {currentView === 'prospects' && (
          <PageContainer variant="standard">
            <ProspectsView />
          </PageContainer>
        )}

        {currentView === 'parts-accessories' && (
          <PageContainer variant="standard">
            <PartsAccessoriesAdminView />
          </PageContainer>
        )}

        {currentView === 'insurances' && (
          <PageContainer variant="standard">
            <InsurancesAdminView />
          </PageContainer>
        )}

        {currentView === 'voice-assistant' && (
          <PageContainer variant="wide">
            <VoiceAssistantAdminView />
          </PageContainer>
        )}

        {currentView === 'architektur' && (
          <PageContainer variant="standard">
            <ArchitekturView
              isDarkMode={isDarkMode}
              initialCategory={archCategory as 'overview' | 'signals' | 'workers' | 'health' | 'trips' | 'connectivity' | 'frontend' | 'modules' | 'integrations' | undefined}
            />
          </PageContainer>
        )}

        {currentView === 'changes' && (
          <PageContainer variant="standard">
            <ChangesView isDarkMode={isDarkMode} />
          </PageContainer>
        )}

        {currentView === 'battery-v2-shadow-inspection' && (
          <PageContainer variant="wide">
            <BatteryV2ShadowInspectionView
              isDarkMode={isDarkMode}
              organizations={organizations.map((o) => ({ id: o.id, companyName: o.company_name }))}
            />
          </PageContainer>
        )}

        {currentView === 'battery-v2-hv-inspection' && (
          <PageContainer variant="wide">
            <HvBatteryInspectionView
              organizations={organizations.map((o) => ({ id: o.id, companyName: o.company_name }))}
            />
          </PageContainer>
        )}

        {currentView === 'vsi-intelligence' && (
          <PageContainer variant="wide">
            <VsiMasterIntelligenceView />
          </PageContainer>
        )}

        {currentView === 'apds-intelligence' && (
          <PageContainer variant="wide">
            <ApdsMasterIntelligenceView />
          </PageContainer>
        )}

        {currentView === 'tire-v3-calibration-center' && (
          <PageContainer variant="wide">
            <TireCalibrationCenterView
              organizations={organizations.map((o) => ({ id: o.id, companyName: o.company_name }))}
            />
          </PageContainer>
        )}

        {currentView === 'high-mobility' && (
          <PageContainer variant="standard">
            <HighMobilityDataView initialTab={hmTab} />
          </PageContainer>
        )}
      </MasterMfaGate>
    </MasterAdminShell>
  );
}

export default function App() {
  return (
    <OrganizationsOperationalRefreshProvider>
      <MasterAppInner />
    </OrganizationsOperationalRefreshProvider>
  );
}