import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Loader2, Package, Plus, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { useLanguage } from '../../i18n/LanguageContext';
import { api } from '../../lib/api';
import { DataTable, EmptyState, MetricCard, SectionHeader } from '../../components/patterns';
import { MasterPageHeader } from '../shell';
import { MasterErrorState, MasterLoadingState } from '../shell/MasterPageStates';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select';
import type { Organization } from '../data/platform-data';
import {
  isPhysicalDeviceInventoryStatus,
  isPhysicalDeviceModelCode,
  PHYSICAL_DEVICE_INVENTORY_STATUSES,
  PHYSICAL_DEVICE_MODEL_CODES,
  PDI_IDENTITY_DRIFT_REASON_CODES,
  type PdiIdentityDriftReasonCode,
  type PdiIdentityMonitoringDeviceRowDto,
  type PdiIdentityMonitoringSnapshotDto,
  type PhysicalDeviceListItemDto,
  type PhysicalDeviceStockSummaryDto,
} from '../../lib/physical-device-inventory.types';
import { PhysicalDeviceDetailDrawer } from './PhysicalDeviceDetailDrawer';
import { syncPdiDeviceIdInUrl } from './pdi-inventory-url';
import { cn } from '../../components/ui/utils';

const PAGE_SIZE = 50;

function driftStatusTone(status: PdiIdentityDriftReasonCode): string {
  switch (status) {
    case 'MATCH':
      return 'text-emerald-700 dark:text-emerald-300';
    case 'IDENTITY_UNCONFIRMED':
      return 'text-amber-800 dark:text-amber-200';
    case 'SWAP_SUSPECTED':
    case 'UNKNOWN_DEVICE':
    case 'ASSIGNMENT_MISMATCH':
      return 'text-red-700 dark:text-red-300';
    default:
      return 'text-muted-foreground';
  }
}

interface PhysicalDeviceInventoryHubProps {
  organizations: Organization[];
  onNavigateView?: (view: string, params?: Record<string, string>) => void;
}

export function PhysicalDeviceInventoryHub({
  organizations,
  onNavigateView,
}: PhysicalDeviceInventoryHubProps) {
  const { t, locale } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [summary, setSummary] = useState<PhysicalDeviceStockSummaryDto | null>(null);
  const [identitySnapshot, setIdentitySnapshot] = useState<PdiIdentityMonitoringSnapshotDto | null>(
    null,
  );
  const [items, setItems] = useState<PhysicalDeviceListItemDto[]>([]);
  const [listTotal, setListTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [modelFilter, setModelFilter] = useState<string>('all');
  const [locationFilter, setLocationFilter] = useState('');
  const [ownerFilter, setOwnerFilter] = useState<string>('all');
  const [driftFilter, setDriftFilter] = useState<string>('all');
  const [intakeOpen, setIntakeOpen] = useState(false);
  const [intakeSubmitting, setIntakeSubmitting] = useState(false);
  const [intakeModel, setIntakeModel] = useState<(typeof PHYSICAL_DEVICE_MODEL_CODES)[number]>(
    'RUPTELA_R1',
  );
  const [intakeSerial, setIntakeSerial] = useState('');
  const [intakeImei, setIntakeImei] = useState('');
  const [intakeLocation, setIntakeLocation] = useState('');
  const [intakeOwnerOrgId, setIntakeOwnerOrgId] = useState<string>('platform');
  const [intakeNotes, setIntakeNotes] = useState('');
  const [detailDeviceId, setDetailDeviceId] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const drawerReturnFocusRef = useRef<HTMLElement | null>(null);

  const openDeviceDetail = useCallback((id: string) => {
    setDetailDeviceId(id);
    setDetailOpen(true);
    syncPdiDeviceIdInUrl(id);
  }, []);

  const handleDetailOpenChange = useCallback((next: boolean) => {
    setDetailOpen(next);
    if (!next) {
      setDetailDeviceId(null);
      syncPdiDeviceIdInUrl(null);
    }
  }, []);

  const syncDrawerFromUrl = useCallback(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const deepLinkId = params.get('pdiDeviceId') ?? params.get('physicalDeviceId');
    if (deepLinkId && /^[0-9a-f-]{36}$/i.test(deepLinkId.trim())) {
      setDetailDeviceId(deepLinkId.trim());
      setDetailOpen(true);
    } else {
      setDetailOpen(false);
      setDetailDeviceId(null);
    }
  }, []);

  useEffect(() => {
    syncDrawerFromUrl();
    window.addEventListener('popstate', syncDrawerFromUrl);
    return () => window.removeEventListener('popstate', syncDrawerFromUrl);
  }, [syncDrawerFromUrl]);

  const monitoringByDeviceId = useMemo(() => {
    const map = new Map<string, PdiIdentityMonitoringDeviceRowDto>();
    if (identitySnapshot) {
      for (const row of identitySnapshot.devices) {
        map.set(row.physicalDeviceId, row);
      }
    }
    return map;
  }, [identitySnapshot]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    const offset = (page - 1) * PAGE_SIZE;
    try {
      const [summaryRes, listRes, snapshotRes] = await Promise.all([
        api.admin.physicalDeviceInventory.summary(),
        api.admin.physicalDeviceInventory.listDevices({
          search: search.trim() || undefined,
          status:
            statusFilter !== 'all' && isPhysicalDeviceInventoryStatus(statusFilter)
              ? statusFilter
              : undefined,
          modelCode:
            modelFilter !== 'all' && isPhysicalDeviceModelCode(modelFilter) ? modelFilter : undefined,
          warehouseLocation: locationFilter.trim() || undefined,
          ownerOrganizationId:
            ownerFilter !== 'all' && ownerFilter !== 'platform' ? ownerFilter : undefined,
          limit: PAGE_SIZE,
          offset,
          sortBy: 'recordedAt',
          sortOrder: 'desc',
        }),
        api.admin.physicalDeviceInventory.identityMonitoringLiveSnapshot().catch(() => null),
      ]);
      setSummary(summaryRes);
      setItems(listRes.items);
      setListTotal(listRes.total);
      setIdentitySnapshot(snapshotRes);
    } catch {
      setLoadError(true);
      toast.error(t('master.physicalDeviceInventory.load.listError'));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, modelFilter, locationFilter, ownerFilter, page, t]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, modelFilter, locationFilter, ownerFilter, driftFilter]);

  const orgNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const org of organizations) {
      map.set(org.id, org.company_name);
    }
    return map;
  }, [organizations]);

  const identityHeadline = summary?.identitySummary ?? identitySnapshot?.summary ?? null;

  const staleDriftRows = useMemo(
    () => identitySnapshot?.devices.some((d) => d.evidenceStale) ?? false,
    [identitySnapshot],
  );

  const totalPages = Math.max(1, Math.ceil(listTotal / PAGE_SIZE));
  const rangeStart = listTotal === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * PAGE_SIZE, listTotal);

  const visibleItems = useMemo(() => {
    let rows = items;
    if (ownerFilter === 'platform') {
      rows = rows.filter((row) => !row.ownerOrganizationId);
    }
    if (
      driftFilter !== 'all' &&
      PDI_IDENTITY_DRIFT_REASON_CODES.includes(driftFilter as PdiIdentityDriftReasonCode)
    ) {
      const code = driftFilter as PdiIdentityDriftReasonCode;
      rows = rows.filter((row) => monitoringByDeviceId.get(row.id)?.identityStatus === code);
    }
    return rows;
  }, [items, ownerFilter, driftFilter, monitoringByDeviceId]);

  const handleIntake = async () => {
    if (!intakeLocation.trim()) return;
    setIntakeSubmitting(true);
    try {
      await api.admin.physicalDeviceInventory.manualIntake({
        modelCode: intakeModel,
        serialNumber: intakeSerial.trim() || undefined,
        imei: intakeImei.trim() || undefined,
        warehouseLocation: intakeLocation.trim(),
        ownerOrganizationId: intakeOwnerOrgId === 'platform' ? null : intakeOwnerOrgId,
        intakeNotes: intakeNotes.trim() || undefined,
      });
      toast.success(t('master.physicalDeviceInventory.intakeSuccess'));
      setIntakeOpen(false);
      setIntakeSerial('');
      setIntakeImei('');
      setIntakeNotes('');
      await load();
    } catch {
      toast.error(t('master.physicalDeviceInventory.intakeError'));
    } finally {
      setIntakeSubmitting(false);
    }
  };

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setModelFilter('all');
    setLocationFilter('');
    setOwnerFilter('all');
    setDriftFilter('all');
  };

  const columns = useMemo(
    () => [
      {
        key: 'internalInventoryNumber',
        header: t('master.physicalDeviceInventory.col.inventoryNumber'),
        cell: (row: PhysicalDeviceListItemDto) => row.internalInventoryNumber,
      },
      {
        key: 'modelCode',
        header: t('master.physicalDeviceInventory.col.model'),
        cell: (row: PhysicalDeviceListItemDto) =>
          t(`master.physicalDeviceInventory.model.${row.modelCode}`),
      },
      {
        key: 'status',
        header: t('master.physicalDeviceInventory.col.status'),
        cell: (row: PhysicalDeviceListItemDto) =>
          t(`master.physicalDeviceInventory.status.${row.status}`),
      },
      {
        key: 'inventoryIdentity',
        header: t('master.physicalDeviceInventory.col.identity'),
        cell: (row: PhysicalDeviceListItemDto) =>
          t(`master.physicalDeviceInventory.identity.${row.identityStatus}`),
      },
      {
        key: 'driftAlignment',
        header: t('master.physicalDeviceInventory.col.driftAlignment'),
        cell: (row: PhysicalDeviceListItemDto) => {
          const drift = monitoringByDeviceId.get(row.id)?.identityStatus;
          if (!drift) return '—';
          return (
            <span className={cn('text-xs font-medium', driftStatusTone(drift))}>
              {t(`master.physicalDeviceInventory.monitoring.status.${drift}`)}
            </span>
          );
        },
      },
      {
        key: 'vehicle',
        header: t('master.physicalDeviceInventory.col.vehicle'),
        cell: (row: PhysicalDeviceListItemDto) => {
          const label =
            row.currentVehicle?.displayLabel ??
            (row.currentVehicleId ? row.currentVehicleId : null);
          if (!label) return t('master.physicalDeviceInventory.noVehicle');
          if (!row.currentVehicleId || !onNavigateView) return label;
          return (
            <button
              type="button"
              className="text-left text-sm text-primary hover:underline"
              onClick={(e) => {
                e.stopPropagation();
                onNavigateView('vehicles', {
                  vehicleId: row.currentVehicleId!,
                  cvSection: 'overview',
                });
              }}
            >
              {label}
            </button>
          );
        },
      },
      {
        key: 'ownerOrganization',
        header: t('master.physicalDeviceInventory.col.ownerOrg'),
        cell: (row: PhysicalDeviceListItemDto) => {
          const name =
            row.ownerOrganization?.displayName ??
            (row.ownerOrganizationId
              ? orgNameById.get(row.ownerOrganizationId) ?? row.ownerOrganizationId
              : null);
          if (!name) return t('master.physicalDeviceInventory.ownerPlatform');
          if (!row.ownerOrganizationId || !onNavigateView) return name;
          return (
            <button
              type="button"
              className="text-left text-sm text-primary hover:underline"
              onClick={(e) => {
                e.stopPropagation();
                onNavigateView('organizations', { orgId: row.ownerOrganizationId! });
              }}
            >
              {name}
            </button>
          );
        },
      },
      {
        key: 'assignedOrganization',
        header: t('master.physicalDeviceInventory.col.assignedOrg'),
        cell: (row: PhysicalDeviceListItemDto) => {
          const assigned = row.assignedOrganization?.displayName;
          if (!assigned) return '—';
          const assignedId = row.assignedOrganization?.organizationId;
          if (!assignedId || !onNavigateView) return assigned;
          return (
            <button
              type="button"
              className="text-left text-sm text-primary hover:underline"
              onClick={(e) => {
                e.stopPropagation();
                onNavigateView('organizations', { orgId: assignedId });
              }}
            >
              {assigned}
            </button>
          );
        },
      },
      {
        key: 'serialNumberMasked',
        header: t('master.physicalDeviceInventory.col.serial'),
        cell: (row: PhysicalDeviceListItemDto) => row.serialNumberMasked ?? '—',
      },
      {
        key: 'imeiMasked',
        header: t('master.physicalDeviceInventory.col.imei'),
        cell: (row: PhysicalDeviceListItemDto) => row.imeiMasked ?? '—',
      },
      {
        key: 'dimoToken',
        header: t('master.physicalDeviceInventory.monitoring.col.token'),
        cell: (row: PhysicalDeviceListItemDto) => {
          const monitoring = monitoringByDeviceId.get(row.id);
          return monitoring?.dimoTokenId ?? '—';
        },
      },
      {
        key: 'expectedSerial',
        header: t('master.physicalDeviceInventory.monitoring.col.expected'),
        cell: (row: PhysicalDeviceListItemDto) => {
          const monitoring = monitoringByDeviceId.get(row.id);
          return monitoring?.expectedSerialMasked ?? '—';
        },
      },
      {
        key: 'observedSerial',
        header: t('master.physicalDeviceInventory.monitoring.col.observed'),
        cell: (row: PhysicalDeviceListItemDto) => {
          const monitoring = monitoringByDeviceId.get(row.id);
          return monitoring?.observedSerialMasked ?? '—';
        },
      },
      {
        key: 'warehouseLocation',
        header: t('master.physicalDeviceInventory.col.location'),
        cell: (row: PhysicalDeviceListItemDto) => row.warehouseLocation,
      },
    ],
    [t, orgNameById, monitoringByDeviceId, onNavigateView],
  );

  const kpiLoading = loading && !summary;

  return (
    <div className="space-y-6" data-testid="physical-device-inventory-hub">
      <MasterPageHeader
        title={t('master.physicalDeviceInventory.title')}
        description={t('master.physicalDeviceInventory.description')}
        icon={<Package className="h-6 w-6" />}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
              <RefreshCw className="h-4 w-4 mr-2" />
              {t('master.physicalDeviceInventory.refresh')}
            </Button>
            <Button size="sm" onClick={() => setIntakeOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              {t('master.physicalDeviceInventory.intakeButton')}
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
        <MetricCard
          label={t('master.physicalDeviceInventory.kpi.total')}
          value={summary?.total ?? (kpiLoading ? '…' : 0)}
        />
        <MetricCard
          label={t('master.physicalDeviceInventory.kpi.available')}
          value={summary?.byStatus?.AVAILABLE ?? (kpiLoading ? '…' : 0)}
        />
        <MetricCard
          label={t('master.physicalDeviceInventory.kpi.installed')}
          value={summary?.byStatus?.INSTALLED ?? (kpiLoading ? '…' : 0)}
        />
        <MetricCard
          label={t('master.physicalDeviceInventory.kpi.pendingReturn')}
          value={summary?.byStatus?.PENDING_RETURN ?? (kpiLoading ? '…' : 0)}
        />
        <MetricCard
          label={t('master.physicalDeviceInventory.kpi.defective')}
          value={summary?.byStatus?.DEFECTIVE ?? (kpiLoading ? '…' : 0)}
        />
        <MetricCard
          label={t('master.physicalDeviceInventory.kpi.identityMatch')}
          value={identityHeadline?.matchCount ?? (kpiLoading ? '…' : '—')}
        />
        <MetricCard
          label={t('master.physicalDeviceInventory.kpi.identityDrift')}
          value={identityHeadline?.driftCount ?? (kpiLoading ? '…' : '—')}
        />
        <MetricCard
          label={t('master.physicalDeviceInventory.kpi.identityUnconfirmed')}
          value={identityHeadline?.unconfirmedCount ?? (kpiLoading ? '…' : '—')}
        />
      </div>

      {staleDriftRows && !loading ? (
        <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-900 dark:text-amber-100">
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{t('master.physicalDeviceInventory.monitoring.staleWarning')}</span>
        </div>
      ) : null}

      {identitySnapshot?.lastSuccessfulDimoVehicleSyncAt ? (
        <p className="text-xs text-muted-foreground">
          {t('master.physicalDeviceInventory.monitoring.lastDimoSync')}:{' '}
          {new Date(identitySnapshot.lastSuccessfulDimoVehicleSyncAt).toLocaleString(locale)}
        </p>
      ) : null}

      <SectionHeader title={t('master.physicalDeviceInventory.tableTitle')} />
      <div className="flex flex-wrap items-end gap-3 mb-4">
        <Input
          className="max-w-xs"
          placeholder={t('master.physicalDeviceInventory.searchPlaceholder')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder={t('master.physicalDeviceInventory.filter.status')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('master.physicalDeviceInventory.filter.all')}</SelectItem>
            {PHYSICAL_DEVICE_INVENTORY_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {t(`master.physicalDeviceInventory.status.${s}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={modelFilter} onValueChange={setModelFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder={t('master.physicalDeviceInventory.filter.model')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('master.physicalDeviceInventory.filter.all')}</SelectItem>
            {PHYSICAL_DEVICE_MODEL_CODES.map((m) => (
              <SelectItem key={m} value={m}>
                {t(`master.physicalDeviceInventory.model.${m}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          className="max-w-[200px]"
          placeholder={t('master.physicalDeviceInventory.filter.location')}
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value)}
        />
        <Select value={ownerFilter} onValueChange={setOwnerFilter}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder={t('master.physicalDeviceInventory.filter.owner')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('master.physicalDeviceInventory.filter.all')}</SelectItem>
            <SelectItem value="platform">
              {t('master.physicalDeviceInventory.ownerPlatform')}
            </SelectItem>
            {organizations.map((org) => (
              <SelectItem key={org.id} value={org.id}>
                {org.company_name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={driftFilter} onValueChange={setDriftFilter}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder={t('master.physicalDeviceInventory.filter.drift')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('master.physicalDeviceInventory.filter.all')}</SelectItem>
            {PDI_IDENTITY_DRIFT_REASON_CODES.map((code) => (
              <SelectItem key={code} value={code}>
                {t(`master.physicalDeviceInventory.monitoring.status.${code}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
          {t('master.physicalDeviceInventory.filter.clear')}
        </Button>
      </div>

      {loadError ? (
        <MasterErrorState
          title={t('master.physicalDeviceInventory.load.listError')}
          onRetry={() => void load()}
        />
      ) : loading && items.length === 0 ? (
        <MasterLoadingState variant="rows" count={6} />
      ) : visibleItems.length === 0 ? (
        <EmptyState title={t('master.physicalDeviceInventory.empty')} />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={visibleItems}
            getRowKey={(row) => row.id}
            onRowClick={(row) => {
              if (document.activeElement instanceof HTMLElement) {
                drawerReturnFocusRef.current = document.activeElement;
              }
              // Defer open so the opening click cannot hit the Radix sheet overlay as an outside dismiss.
              window.setTimeout(() => openDeviceDetail(row.id), 0);
            }}
          />
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <p className="text-xs text-muted-foreground">
              {t('master.physicalDeviceInventory.pagination.range', {
                start: String(rangeStart),
                end: String(rangeEnd),
                total: String(listTotal),
              })}
            </p>
            {totalPages > 1 ? (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  {t('master.physicalDeviceInventory.pagination.back')}
                </Button>
                <span className="text-xs text-muted-foreground">
                  {t('master.physicalDeviceInventory.pagination.pageOf', {
                    page: String(page),
                    total: String(totalPages),
                  })}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages || loading}
                  onClick={() => setPage((p) => p + 1)}
                >
                  {t('master.physicalDeviceInventory.pagination.forward')}
                </Button>
              </div>
            ) : null}
          </div>
        </>
      )}

      <PhysicalDeviceDetailDrawer
        deviceId={detailDeviceId}
        open={detailOpen}
        onOpenChange={handleDetailOpenChange}
        onUpdated={() => void load()}
        returnFocusRef={drawerReturnFocusRef}
        onNavigateView={onNavigateView}
        identityMonitoring={
          detailDeviceId ? monitoringByDeviceId.get(detailDeviceId) ?? null : null
        }
        identityEvaluatedAt={identitySnapshot?.evaluatedAt ?? null}
      />

      <Dialog open={intakeOpen} onOpenChange={setIntakeOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t('master.physicalDeviceInventory.intakeTitle')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>{t('master.physicalDeviceInventory.filter.model')}</Label>
              <Select
                value={intakeModel}
                onValueChange={(v) => {
                  if (isPhysicalDeviceModelCode(v)) setIntakeModel(v);
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PHYSICAL_DEVICE_MODEL_CODES.map((m) => (
                    <SelectItem key={m} value={m}>
                      {t(`master.physicalDeviceInventory.model.${m}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t('master.physicalDeviceInventory.serialNumber')}</Label>
              <Input value={intakeSerial} onChange={(e) => setIntakeSerial(e.target.value)} />
            </div>
            <div>
              <Label>{t('master.physicalDeviceInventory.imei')}</Label>
              <Input value={intakeImei} onChange={(e) => setIntakeImei(e.target.value)} />
            </div>
            <div>
              <Label>{t('master.physicalDeviceInventory.warehouseLocation')}</Label>
              <Input value={intakeLocation} onChange={(e) => setIntakeLocation(e.target.value)} />
            </div>
            <div>
              <Label>{t('master.physicalDeviceInventory.ownerOrg')}</Label>
              <Select value={intakeOwnerOrgId} onValueChange={setIntakeOwnerOrgId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="platform">
                    {t('master.physicalDeviceInventory.ownerPlatform')}
                  </SelectItem>
                  {organizations.map((org) => (
                    <SelectItem key={org.id} value={org.id}>
                      {org.company_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t('master.physicalDeviceInventory.intakeNotes')}</Label>
              <Input value={intakeNotes} onChange={(e) => setIntakeNotes(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIntakeOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              onClick={() => void handleIntake()}
              disabled={intakeSubmitting || !intakeLocation.trim()}
            >
              {intakeSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {t('master.physicalDeviceInventory.intakeSubmit')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}