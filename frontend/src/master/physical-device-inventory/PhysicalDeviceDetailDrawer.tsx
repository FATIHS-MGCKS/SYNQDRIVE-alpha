import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { DetailDrawer, StatusChip } from '../../components/patterns';
import { SkeletonCard } from '../../components/patterns/states';
import { Button } from '../../components/ui/button';
import { Checkbox } from '../../components/ui/checkbox';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/ui/tabs';
import { Textarea } from '../../components/ui/textarea';
import { useLanguage, type TranslationKey } from '../../i18n/LanguageContext';
import { api } from '../../lib/api';
import { getStoredUser } from '../../lib/auth';
import type {
  PdiIdentityMonitoringDeviceRowDto,
  PhysicalDeviceDetailDto,
} from '../../lib/physical-device-inventory.types';
import { cn } from '../../components/ui/utils';
import { PhysicalDeviceIntelligencePanel } from './PhysicalDeviceIntelligencePanel';
import { PdiVehicleInstallTypeahead } from './PdiVehicleInstallTypeahead';

function pdiAuditEventLabel(
  t: (key: TranslationKey) => string,
  eventKind: string,
): string {
  const key = `master.physicalDeviceInventory.audit.${eventKind}` as TranslationKey;
  const label = t(key);
  return label === key ? eventKind : label;
}

function pdiAssignmentKindLabel(
  t: (key: TranslationKey) => string,
  kind: string,
): string {
  const key = `master.physicalDeviceInventory.assignment.${kind}` as TranslationKey;
  const label = t(key);
  return label === key ? kind : label;
}

interface PhysicalDeviceDetailDrawerProps {
  deviceId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdated: () => void;
  returnFocusRef?: RefObject<HTMLElement | null>;
  onNavigateView?: (view: string, params?: Record<string, string>) => void;
  identityMonitoring?: PdiIdentityMonitoringDeviceRowDto | null;
  identityEvaluatedAt?: string | null;
}

type HistorySortKey = 'date' | 'label';

function EntityNavChip({
  label,
  onClick,
}: {
  label: string;
  onClick?: () => void;
}) {
  if (!onClick) {
    return <StatusChip tone="neutral">{label}</StatusChip>;
  }
  return (
    <button type="button" onClick={onClick} className="inline-flex max-w-full">
      <StatusChip tone="neutral" className="cursor-pointer hover:bg-muted">
        {label}
      </StatusChip>
    </button>
  );
}

export function PhysicalDeviceDetailDrawer({
  deviceId,
  open,
  onOpenChange,
  onUpdated,
  returnFocusRef,
  onNavigateView,
  identityMonitoring = null,
  identityEvaluatedAt = null,
}: PhysicalDeviceDetailDrawerProps) {
  const { t, locale } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [detail, setDetail] = useState<PhysicalDeviceDetailDto | null>(null);
  const [reconcileVehicleId, setReconcileVehicleId] = useState('');
  const [reconcileVehicleLabel, setReconcileVehicleLabel] = useState('');
  const [installVehicleId, setInstallVehicleId] = useState('');
  const [installVehicleLabel, setInstallVehicleLabel] = useState('');
  const [installConfirm, setInstallConfirm] = useState(false);
  const [uninstallReason, setUninstallReason] = useState('');
  const [uninstallConfirm, setUninstallConfirm] = useState(false);
  const [uninstallReturn, setUninstallReturn] = useState(false);
  const [uninstallWarehouse, setUninstallWarehouse] = useState('');
  const [uninstallDefective, setUninstallDefective] = useState(false);
  const [defectDescription, setDefectDescription] = useState('');
  const [returnWarehouse, setReturnWarehouse] = useState('');
  const [returnConfirm, setReturnConfirm] = useState(false);
  const [lostEvidence, setLostEvidence] = useState('');
  const [retireReason, setRetireReason] = useState('');
  const [retireConfirm, setRetireConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [auditSort, setAuditSort] = useState<{ key: HistorySortKey; desc: boolean }>({
    key: 'date',
    desc: true,
  });
  const [assignmentSort, setAssignmentSort] = useState<{ key: HistorySortKey; desc: boolean }>({
    key: 'date',
    desc: true,
  });
  const uninstallIdempotencyKey = useRef(crypto.randomUUID());
  const returnIdempotencyKey = useRef(crypto.randomUUID());
  const defectiveIdempotencyKey = useRef(crypto.randomUUID());
  const lostIdempotencyKey = useRef(crypto.randomUUID());
  const retireIdempotencyKey = useRef(crypto.randomUUID());

  const reviewerUserId = getStoredUser()?.id ?? '';

  const resetActionState = useCallback(() => {
    setReconcileVehicleId('');
    setReconcileVehicleLabel('');
    setInstallVehicleId('');
    setInstallVehicleLabel('');
    setInstallConfirm(false);
    setUninstallReason('');
    setUninstallConfirm(false);
    setUninstallReturn(false);
    setUninstallWarehouse('');
    setUninstallDefective(false);
    setDefectDescription('');
    setReturnWarehouse('');
    setReturnConfirm(false);
    setLostEvidence('');
    setRetireReason('');
    setRetireConfirm(false);
  }, []);

  const loadDetail = useCallback(async () => {
    if (!deviceId) return;
    setLoading(true);
    try {
      const d = await api.admin.physicalDeviceInventory.getDevice(deviceId);
      setDetail(d);
      resetActionState();
      if (d.currentVehicle?.displayLabel) {
        setReconcileVehicleLabel(d.currentVehicle.displayLabel);
      }
    } catch {
      toast.error(t('master.physicalDeviceInventory.intakeError'));
    } finally {
      setLoading(false);
    }
  }, [deviceId, resetActionState, t]);

  useEffect(() => {
    if (open && deviceId) {
      void loadDetail();
    }
    if (!open) {
      setDetail(null);
      resetActionState();
    }
  }, [open, deviceId, loadDetail, resetActionState]);

  const handleVerify = async () => {
    if (!deviceId || !reconcileVehicleId || !reviewerUserId) return;
    setSubmitting(true);
    try {
      await api.admin.physicalDeviceInventory.verifyIdentity(deviceId, {
        attestationKind: 'PROVIDER_DIMO_SERIAL_RECONCILIATION',
        providerReconciliationVehicleId: reconcileVehicleId,
        reviewerUserId,
      });
      toast.success(t('master.physicalDeviceInventory.verifySuccess'));
      await loadDetail();
      onUpdated();
    } catch {
      toast.error(t('master.physicalDeviceInventory.verifyError'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleUninstall = async () => {
    if (!deviceId || !detail?.currentVehicleId || !detail.activeInstallAssignmentId) return;
    if (!uninstallConfirm || !uninstallReason.trim()) return;
    if (uninstallReturn && !uninstallWarehouse.trim()) return;
    if (uninstallDefective && !defectDescription.trim()) return;
    setSubmitting(true);
    try {
      await api.admin.physicalDeviceInventory.uninstallFromVehicle(deviceId, {
        vehicleId: detail.currentVehicleId,
        assignmentId: detail.activeInstallAssignmentId,
        physicalUninstallConfirmed: true,
        uninstallReason: uninstallReason.trim(),
        deviceConditionAfterUninstall: uninstallDefective ? 'DEFECTIVE' : 'FUNCTIONAL',
        physicalReturnConfirmed: uninstallReturn,
        warehouseLocation: uninstallReturn ? uninstallWarehouse.trim() : undefined,
        defectDescription: uninstallDefective ? defectDescription.trim() : undefined,
        idempotencyKey: uninstallIdempotencyKey.current,
      });
      toast.success(t('master.physicalDeviceInventory.uninstallSuccess'));
      await loadDetail();
      onUpdated();
    } catch {
      toast.error(t('master.physicalDeviceInventory.uninstallError'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReturnToStock = async () => {
    if (!deviceId || !returnWarehouse.trim() || !returnConfirm) return;
    setSubmitting(true);
    try {
      await api.admin.physicalDeviceInventory.returnToStock(deviceId, {
        warehouseLocation: returnWarehouse.trim(),
        physicalReturnConfirmed: true,
        idempotencyKey: returnIdempotencyKey.current,
      });
      toast.success(t('master.physicalDeviceInventory.returnSuccess'));
      await loadDetail();
      onUpdated();
    } catch {
      toast.error(t('master.physicalDeviceInventory.returnError'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkDefective = async () => {
    if (!deviceId || !defectDescription.trim()) return;
    setSubmitting(true);
    try {
      await api.admin.physicalDeviceInventory.markDefective(deviceId, {
        defectDescription: defectDescription.trim(),
        physicalInspectionConfirmed: true,
        idempotencyKey: defectiveIdempotencyKey.current,
      });
      toast.success(t('master.physicalDeviceInventory.defectiveSuccess'));
      await loadDetail();
      onUpdated();
    } catch {
      toast.error(t('master.physicalDeviceInventory.defectiveError'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkLost = async () => {
    if (!deviceId || !lostEvidence.trim()) return;
    setSubmitting(true);
    try {
      await api.admin.physicalDeviceInventory.markLost(deviceId, {
        lossAttestationKind: 'MASTER_ADMIN_LOSS_CONFIRMATION',
        lossEvidenceNotes: lostEvidence.trim(),
        idempotencyKey: lostIdempotencyKey.current,
      });
      toast.success(t('master.physicalDeviceInventory.lostSuccess'));
      await loadDetail();
      onUpdated();
    } catch {
      toast.error(t('master.physicalDeviceInventory.lostError'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetire = async () => {
    if (!deviceId || !retireReason.trim() || !retireConfirm) return;
    setSubmitting(true);
    try {
      await api.admin.physicalDeviceInventory.retire(deviceId, {
        retireReason: retireReason.trim(),
        retirementConfirmation: true,
        idempotencyKey: retireIdempotencyKey.current,
      });
      toast.success(t('master.physicalDeviceInventory.retireSuccess'));
      await loadDetail();
      onUpdated();
    } catch {
      toast.error(t('master.physicalDeviceInventory.retireError'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleInstall = async () => {
    if (!deviceId || !installVehicleId || !installConfirm) return;
    setSubmitting(true);
    try {
      await api.admin.physicalDeviceInventory.installOnVehicle(deviceId, {
        vehicleId: installVehicleId,
        installConfirmation: true,
      });
      toast.success(t('master.physicalDeviceInventory.installSuccess'));
      await loadDetail();
      onUpdated();
    } catch {
      toast.error(t('master.physicalDeviceInventory.installError'));
    } finally {
      setSubmitting(false);
    }
  };

  const vehicleDisplay =
    detail?.currentVehicle?.displayLabel ??
    (detail?.currentVehicleId ? detail.currentVehicleId : null);

  const ownerLabel =
    detail?.ownerOrganization?.displayName ??
    (detail?.ownerOrganizationId
      ? detail.ownerOrganizationId
      : detail
        ? t('master.physicalDeviceInventory.ownerPlatform')
        : null);

  const sortedAudit = useMemo(() => {
    if (!detail) return [];
    const rows = [...detail.auditHistory];
    rows.sort((a, b) => {
      const cmp =
        auditSort.key === 'date'
          ? new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
          : pdiAuditEventLabel(t, a.eventKind).localeCompare(
              pdiAuditEventLabel(t, b.eventKind),
            );
      return auditSort.desc ? -cmp : cmp;
    });
    return rows;
  }, [auditSort, detail, t]);

  const sortedAssignments = useMemo(() => {
    if (!detail) return [];
    const rows = [...detail.assignmentHistory];
    rows.sort((a, b) => {
      const cmp =
        assignmentSort.key === 'date'
          ? new Date(a.effectiveFrom).getTime() - new Date(b.effectiveFrom).getTime()
          : pdiAssignmentKindLabel(t, a.assignmentKind).localeCompare(
              pdiAssignmentKindLabel(t, b.assignmentKind),
            );
      return assignmentSort.desc ? -cmp : cmp;
    });
    return rows;
  }, [assignmentSort, detail, t]);

  const showVerifyFooter =
    detail?.identityStatus === 'NEEDS_CLARIFICATION' && detail.modelCode === 'RUPTELA_R1';
  const showInstallFooter = Boolean(detail?.installEligible);

  return (
    <DetailDrawer
      sheetTestId="physical-device-inventory-detail-drawer"
      open={open && !!deviceId}
      onOpenChange={onOpenChange}
      eyebrow={t('master.physicalDeviceInventory.drawer.eyebrow')}
      title={detail?.internalInventoryNumber ?? t('master.physicalDeviceInventory.detailTitle')}
      description={
        detail ? t(`master.physicalDeviceInventory.model.${detail.modelCode}`) : undefined
      }
      status={
        detail ? (
          <StatusChip tone="neutral">{t(`master.physicalDeviceInventory.status.${detail.status}`)}</StatusChip>
        ) : undefined
      }
      widthClassName="sm:max-w-[560px]"
      closeLabel={t('master.physicalDeviceInventory.drawer.close')}
      returnFocusRef={returnFocusRef}
      footer={
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
          {showVerifyFooter ? (
            <Button
              type="button"
              size="sm"
              disabled={submitting || !reconcileVehicleId}
              onClick={() => void handleVerify()}
            >
              {t('master.physicalDeviceInventory.verifySubmit')}
            </Button>
          ) : null}
          {showInstallFooter ? (
            <Button
              type="button"
              size="sm"
              disabled={submitting || !installVehicleId || !installConfirm}
              onClick={() => void handleInstall()}
            >
              {t('master.physicalDeviceInventory.installSubmit')}
            </Button>
          ) : null}
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
        </div>
      }
    >
      <div className="space-y-6 text-sm">
      {loading || !detail ? (
        <SkeletonCard className="h-56" />
      ) : (
        <>
          <section aria-labelledby="pdi-section-identity">
            <h3 id="pdi-section-identity" className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
              {t('master.physicalDeviceInventory.drawer.section.identity')}
            </h3>
            <dl className="grid gap-2">
              <div>
                <dt className="text-muted-foreground">{t('master.physicalDeviceInventory.col.inventoryNumber')}</dt>
                <dd className="font-mono">{detail.internalInventoryNumber}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t('master.physicalDeviceInventory.col.serial')}</dt>
                <dd>{detail.serialNumberMasked ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t('master.physicalDeviceInventory.col.imei')}</dt>
                <dd>{detail.imeiMasked ?? '—'}</dd>
              </div>
            </dl>
          </section>

          <section aria-labelledby="pdi-section-lifecycle">
            <h3 id="pdi-section-lifecycle" className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
              {t('master.physicalDeviceInventory.drawer.section.lifecycle')}
            </h3>
            <dl className="grid gap-2">
              <div>
                <dt className="text-muted-foreground">{t('master.physicalDeviceInventory.col.status')}</dt>
                <dd>{t(`master.physicalDeviceInventory.status.${detail.status}`)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t('master.physicalDeviceInventory.col.identity')}</dt>
                <dd>{t(`master.physicalDeviceInventory.identity.${detail.identityStatus}`)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t('master.physicalDeviceInventory.col.location')}</dt>
                <dd>{detail.warehouseLocation}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">
                  {t('master.physicalDeviceInventory.drawer.field.recordedAt')}
                </dt>
                <dd>{new Date(detail.recordedAt).toLocaleString(locale)}</dd>
              </div>
              {detail.intakeNotes ? (
                <div>
                  <dt className="text-muted-foreground">
                    {t('master.physicalDeviceInventory.drawer.field.intakeNotes')}
                  </dt>
                  <dd className="whitespace-pre-wrap">{detail.intakeNotes}</dd>
                </div>
              ) : null}
            </dl>
          </section>

          <section aria-labelledby="pdi-section-ownership">
            <h3 id="pdi-section-ownership" className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
              {t('master.physicalDeviceInventory.drawer.section.ownership')}
            </h3>
            <dl className="grid gap-2">
              <div>
                <dt className="text-muted-foreground">{t('master.physicalDeviceInventory.ownerOrg')}</dt>
                <dd>
                  {ownerLabel ? (
                    <EntityNavChip
                      label={ownerLabel}
                      onClick={
                        detail.ownerOrganizationId && onNavigateView
                          ? () =>
                              onNavigateView('organizations', {
                                orgId: detail.ownerOrganizationId!,
                              })
                          : undefined
                      }
                    />
                  ) : (
                    '—'
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t('master.physicalDeviceInventory.currentVehicle')}</dt>
                <dd>
                  {vehicleDisplay ? (
                    onNavigateView && detail.currentVehicleId ? (
                      <button
                        type="button"
                        className="text-primary hover:underline"
                        onClick={() =>
                          onNavigateView('vehicles', {
                            vehicleId: detail.currentVehicleId!,
                            cvSection: 'overview',
                          })
                        }
                      >
                        {vehicleDisplay}
                      </button>
                    ) : (
                      vehicleDisplay
                    )
                  ) : (
                    t('master.physicalDeviceInventory.noVehicle')
                  )}
                </dd>
              </div>
              {detail.assignedOrganization?.displayName ? (
                <div>
                  <dt className="text-muted-foreground">{t('master.physicalDeviceInventory.col.assignedOrg')}</dt>
                  <dd>
                    <EntityNavChip
                      label={detail.assignedOrganization.displayName}
                      onClick={
                        detail.assignedOrganization.organizationId && onNavigateView
                          ? () =>
                              onNavigateView('organizations', {
                                orgId: detail.assignedOrganization!.organizationId,
                              })
                          : undefined
                      }
                    />
                  </dd>
                </div>
              ) : null}
            </dl>
          </section>

          <section aria-labelledby="pdi-section-identity-alignment">
            <h3
              id="pdi-section-identity-alignment"
              className="mb-2 text-xs font-semibold uppercase text-muted-foreground"
            >
              {t('master.physicalDeviceInventory.drawer.section.identityAlignment')}
            </h3>
            {identityMonitoring ? (
              <dl className="grid gap-2 text-xs">
                <div>
                  <dt className="text-muted-foreground">
                    {t('master.physicalDeviceInventory.monitoring.col.status')}
                  </dt>
                  <dd
                    className={cn(
                      'font-medium',
                      identityMonitoring.identityStatus === 'MATCH'
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-amber-800 dark:text-amber-200',
                    )}
                  >
                    {t(
                      `master.physicalDeviceInventory.monitoring.status.${identityMonitoring.identityStatus}`,
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">
                    {t('master.physicalDeviceInventory.monitoring.col.expected')}
                  </dt>
                  <dd>{identityMonitoring.expectedSerialMasked}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">
                    {t('master.physicalDeviceInventory.monitoring.col.observed')}
                  </dt>
                  <dd>{identityMonitoring.observedSerialMasked ?? '—'}</dd>
                </div>
                {identityEvaluatedAt ? (
                  <div>
                    <dt className="text-muted-foreground">
                      {t('master.physicalDeviceInventory.monitoring.evaluatedAt')}
                    </dt>
                    <dd>{new Date(identityEvaluatedAt).toLocaleString(locale)}</dd>
                  </div>
                ) : null}
                {identityMonitoring.evidenceStale ? (
                  <p className="text-amber-800 dark:text-amber-200">
                    {t('master.physicalDeviceInventory.monitoring.staleWarning')}
                  </p>
                ) : null}
              </dl>
            ) : (
              <p className="text-xs text-muted-foreground">
                {t('master.physicalDeviceInventory.drawer.identityAlignment.notEvaluated')}
              </p>
            )}
          </section>

          <section aria-labelledby="pdi-section-hardware">
            <h3 id="pdi-section-hardware" className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
              {t('master.physicalDeviceInventory.drawer.section.hardware')}
            </h3>
            <dl className="grid gap-2">
              <div>
                <dt className="text-muted-foreground">{t('master.physicalDeviceInventory.col.model')}</dt>
                <dd>{t(`master.physicalDeviceInventory.model.${detail.modelCode}`)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">
                  {t('master.physicalDeviceInventory.drawer.field.manufacturer')}
                </dt>
                <dd>{detail.manufacturer}</dd>
              </div>
              {detail.identityEvidenceSummary ? (
                <div>
                  <dt className="text-muted-foreground">
                    {t('master.physicalDeviceInventory.drawer.field.identityEvidence')}
                  </dt>
                  <dd className="whitespace-pre-wrap text-xs">{detail.identityEvidenceSummary}</dd>
                </div>
              ) : null}
            </dl>
          </section>

          <section aria-labelledby="pdi-section-connections">
            <h3 id="pdi-section-connections" className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
              {t('master.physicalDeviceInventory.drawer.section.connections')}
            </h3>
            <PhysicalDeviceIntelligencePanel
              physicalDeviceId={detail.id}
              organizationId={detail.ownerOrganizationId ?? undefined}
            />
          </section>

          <section aria-labelledby="pdi-section-history">
            <h3 id="pdi-section-history" className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
              {t('master.physicalDeviceInventory.drawer.section.history')}
            </h3>
            <Tabs defaultValue="audit" className="w-full">
              <TabsList className="w-full justify-start overflow-x-auto">
                <TabsTrigger value="assignments">
                  {t('master.physicalDeviceInventory.drawer.history.tab.assignments')}
                </TabsTrigger>
                <TabsTrigger value="audit">
                  {t('master.physicalDeviceInventory.drawer.history.tab.audit')}
                </TabsTrigger>
              </TabsList>
              <TabsContent value="assignments" className="mt-3">
                <div className="max-h-48 overflow-auto rounded-lg border border-border/60">
                  <table className="w-full text-xs">
                    <thead className="sticky top-0 bg-background">
                      <tr>
                        <th className="px-2 py-1.5 text-left font-medium">
                          <button
                            type="button"
                            className="hover:underline"
                            aria-sort={
                              assignmentSort.key === 'label'
                                ? assignmentSort.desc
                                  ? 'descending'
                                  : 'ascending'
                                : 'none'
                            }
                            onClick={() =>
                              setAssignmentSort((s) => ({
                                key: 'label',
                                desc: s.key === 'label' ? !s.desc : false,
                              }))
                            }
                          >
                            {t('master.physicalDeviceInventory.drawer.history.sort.event')}
                          </button>
                        </th>
                        <th className="px-2 py-1.5 text-left font-medium">
                          {t('master.physicalDeviceInventory.col.vehicle')}
                        </th>
                        <th className="px-2 py-1.5 text-left font-medium">
                          <button
                            type="button"
                            className="hover:underline"
                            aria-sort={
                              assignmentSort.key === 'date'
                                ? assignmentSort.desc
                                  ? 'descending'
                                  : 'ascending'
                                : 'none'
                            }
                            onClick={() =>
                              setAssignmentSort((s) => ({
                                key: 'date',
                                desc: s.key === 'date' ? !s.desc : true,
                              }))
                            }
                          >
                            {t('master.physicalDeviceInventory.drawer.history.sort.date')}
                          </button>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedAssignments.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="px-2 py-2 text-muted-foreground">
                            —
                          </td>
                        </tr>
                      ) : (
                        sortedAssignments.map((row) => (
                          <tr key={row.id} className="border-t border-border/40">
                            <td className="px-2 py-1.5 font-medium">
                              {pdiAssignmentKindLabel(t, row.assignmentKind)}
                            </td>
                            <td className="px-2 py-1.5 text-muted-foreground">
                              {row.vehicle?.displayLabel ?? row.vehicleId ?? '—'}
                            </td>
                            <td className="px-2 py-1.5 text-muted-foreground">
                              {new Date(row.effectiveFrom).toLocaleString(locale)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </TabsContent>
              <TabsContent value="audit" className="mt-3">
                <div className="max-h-48 overflow-auto rounded-lg border border-border/60">
                  <table className="w-full text-xs">
                    <thead className="sticky top-0 bg-background">
                      <tr>
                        <th className="px-2 py-1.5 text-left font-medium">
                          <button
                            type="button"
                            className="hover:underline"
                            aria-sort={
                              auditSort.key === 'label'
                                ? auditSort.desc
                                  ? 'descending'
                                  : 'ascending'
                                : 'none'
                            }
                            onClick={() =>
                              setAuditSort((s) => ({
                                key: 'label',
                                desc: s.key === 'label' ? !s.desc : false,
                              }))
                            }
                          >
                            {t('master.physicalDeviceInventory.drawer.history.sort.event')}
                          </button>
                        </th>
                        <th className="px-2 py-1.5 text-left font-medium">
                          <button
                            type="button"
                            className="hover:underline"
                            aria-sort={
                              auditSort.key === 'date'
                                ? auditSort.desc
                                  ? 'descending'
                                  : 'ascending'
                                : 'none'
                            }
                            onClick={() =>
                              setAuditSort((s) => ({
                                key: 'date',
                                desc: s.key === 'date' ? !s.desc : true,
                              }))
                            }
                          >
                            {t('master.physicalDeviceInventory.drawer.history.sort.date')}
                          </button>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedAudit.map((e) => (
                        <tr key={e.id} className="border-t border-border/40">
                          <td className="px-2 py-1.5 font-medium">
                            {pdiAuditEventLabel(t, e.eventKind)}
                          </td>
                          <td className="px-2 py-1.5 text-muted-foreground">
                            {new Date(e.createdAt).toLocaleString(locale)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </TabsContent>
            </Tabs>
          </section>

          <section aria-labelledby="pdi-section-actions" className="space-y-4 border-t border-border/60 pt-4">
            <h3 id="pdi-section-actions" className="text-xs font-semibold uppercase text-muted-foreground">
              {t('master.physicalDeviceInventory.drawer.section.actions')}
            </h3>

            {detail.identityStatus === 'NEEDS_CLARIFICATION' && detail.modelCode === 'RUPTELA_R1' && (
              <div className="space-y-3 rounded-lg border p-4">
                <p className="font-medium">{t('master.physicalDeviceInventory.verifyTitle')}</p>
                <p className="text-xs text-muted-foreground">
                  {t('master.physicalDeviceInventory.verifyDescription')}
                </p>
                <Label htmlFor="pdi-verify-vehicle">
                  {t('master.physicalDeviceInventory.verifyReconcileVehicle')}
                </Label>
                <PdiVehicleInstallTypeahead
                  id="pdi-verify-vehicle"
                  value={reconcileVehicleId}
                  selectedLabel={reconcileVehicleLabel}
                  organizationId={detail.ownerOrganizationId}
                  onSelect={(id, label) => {
                    setReconcileVehicleId(id);
                    setReconcileVehicleLabel(label);
                  }}
                  disabled={submitting}
                />
                <Button
                  size="sm"
                  disabled={submitting || !reconcileVehicleId}
                  onClick={() => void handleVerify()}
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {t('master.physicalDeviceInventory.verifySubmit')}
                </Button>
              </div>
            )}

            {detail.status === 'INSTALLED' && detail.activeInstallAssignmentId && detail.currentVehicleId && (
              <div className="space-y-3 rounded-lg border border-amber-500/30 p-4">
                <p className="font-medium">{t('master.physicalDeviceInventory.uninstallTitle')}</p>
                <p className="text-xs text-muted-foreground">
                  {t('master.physicalDeviceInventory.uninstallVehicleHint', {
                    vehicleId: vehicleDisplay ?? detail.currentVehicleId,
                    serial: detail.serialNumberMasked ?? '—',
                  })}
                </p>
                <Label>{t('master.physicalDeviceInventory.uninstallReason')}</Label>
                <Textarea value={uninstallReason} onChange={(e) => setUninstallReason(e.target.value)} rows={2} />
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="uninstall-defective"
                    checked={uninstallDefective}
                    onCheckedChange={(v) => setUninstallDefective(v === true)}
                  />
                  <Label htmlFor="uninstall-defective" className="font-normal">
                    {t('master.physicalDeviceInventory.uninstallDefectiveLabel')}
                  </Label>
                </div>
                {uninstallDefective && (
                  <>
                    <Label>{t('master.physicalDeviceInventory.defectDescription')}</Label>
                    <Textarea
                      value={defectDescription}
                      onChange={(e) => setDefectDescription(e.target.value)}
                      rows={2}
                    />
                  </>
                )}
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="uninstall-return"
                    checked={uninstallReturn}
                    onCheckedChange={(v) => setUninstallReturn(v === true)}
                  />
                  <Label htmlFor="uninstall-return" className="font-normal">
                    {t('master.physicalDeviceInventory.uninstallReturnLabel')}
                  </Label>
                </div>
                {uninstallReturn && (
                  <>
                    <Label>{t('master.physicalDeviceInventory.returnWarehouse')}</Label>
                    <Input value={uninstallWarehouse} onChange={(e) => setUninstallWarehouse(e.target.value)} />
                  </>
                )}
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="uninstall-confirm"
                    checked={uninstallConfirm}
                    onCheckedChange={(v) => setUninstallConfirm(v === true)}
                  />
                  <Label htmlFor="uninstall-confirm" className="font-normal">
                    {t('master.physicalDeviceInventory.uninstallConfirmLabel')}
                  </Label>
                </div>
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={submitting || !uninstallConfirm || !uninstallReason.trim()}
                  onClick={() => void handleUninstall()}
                >
                  {t('master.physicalDeviceInventory.uninstallSubmit')}
                </Button>
              </div>
            )}

            {detail.status === 'PENDING_RETURN' && !detail.currentVehicleId && (
              <div className="space-y-3 rounded-lg border p-4">
                <p className="font-medium">{t('master.physicalDeviceInventory.returnTitle')}</p>
                <p className="text-xs text-muted-foreground">
                  {t('master.physicalDeviceInventory.pendingReturnHint')}
                </p>
                <Label>{t('master.physicalDeviceInventory.returnWarehouse')}</Label>
                <Input value={returnWarehouse} onChange={(e) => setReturnWarehouse(e.target.value)} />
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="return-confirm"
                    checked={returnConfirm}
                    onCheckedChange={(v) => setReturnConfirm(v === true)}
                  />
                  <Label htmlFor="return-confirm" className="font-normal">
                    {t('master.physicalDeviceInventory.returnConfirmLabel')}
                  </Label>
                </div>
                <Button
                  size="sm"
                  disabled={submitting || !returnConfirm || !returnWarehouse.trim()}
                  onClick={() => void handleReturnToStock()}
                >
                  {t('master.physicalDeviceInventory.returnSubmit')}
                </Button>
              </div>
            )}

            {(detail.status === 'AVAILABLE' || detail.status === 'RESERVED') && !detail.currentVehicleId && (
              <div className="space-y-3 rounded-lg border p-4">
                <p className="font-medium">{t('master.physicalDeviceInventory.defectiveTitle')}</p>
                <Label>{t('master.physicalDeviceInventory.defectDescription')}</Label>
                <Textarea value={defectDescription} onChange={(e) => setDefectDescription(e.target.value)} rows={2} />
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={submitting || !defectDescription.trim()}
                  onClick={() => void handleMarkDefective()}
                >
                  {t('master.physicalDeviceInventory.defectiveSubmit')}
                </Button>
              </div>
            )}

            {detail.status !== 'LOST' && detail.status !== 'RETIRED' && !detail.currentVehicleId && (
              <div className="space-y-3 rounded-lg border p-4">
                <p className="font-medium">{t('master.physicalDeviceInventory.lostTitle')}</p>
                <p className="text-xs text-muted-foreground">{t('master.physicalDeviceInventory.lostHint')}</p>
                <Label>{t('master.physicalDeviceInventory.lostEvidence')}</Label>
                <Textarea value={lostEvidence} onChange={(e) => setLostEvidence(e.target.value)} rows={2} />
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={submitting || !lostEvidence.trim()}
                  onClick={() => void handleMarkLost()}
                >
                  {t('master.physicalDeviceInventory.lostSubmit')}
                </Button>
              </div>
            )}

            {detail.status !== 'RETIRED' && detail.status !== 'INSTALLED' && !detail.currentVehicleId && (
              <div className="space-y-3 rounded-lg border p-4">
                <p className="font-medium">{t('master.physicalDeviceInventory.retireTitle')}</p>
                <Label>{t('master.physicalDeviceInventory.retireReason')}</Label>
                <Textarea value={retireReason} onChange={(e) => setRetireReason(e.target.value)} rows={2} />
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="retire-confirm"
                    checked={retireConfirm}
                    onCheckedChange={(v) => setRetireConfirm(v === true)}
                  />
                  <Label htmlFor="retire-confirm" className="font-normal">
                    {t('master.physicalDeviceInventory.retireConfirmLabel')}
                  </Label>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={submitting || !retireConfirm || !retireReason.trim()}
                  onClick={() => void handleRetire()}
                >
                  {t('master.physicalDeviceInventory.retireSubmit')}
                </Button>
              </div>
            )}

            {detail.installEligible && (
              <div className="space-y-3 rounded-lg border p-4">
                <p className="font-medium">{t('master.physicalDeviceInventory.installTitle')}</p>
                <Label htmlFor="pdi-install-vehicle">{t('master.physicalDeviceInventory.installVehicle')}</Label>
                <PdiVehicleInstallTypeahead
                  id="pdi-install-vehicle"
                  value={installVehicleId}
                  selectedLabel={installVehicleLabel}
                  organizationId={detail.ownerOrganizationId}
                  onSelect={(id, label) => {
                    setInstallVehicleId(id);
                    setInstallVehicleLabel(label);
                  }}
                  disabled={submitting}
                />
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="install-confirm"
                    checked={installConfirm}
                    onCheckedChange={(v) => setInstallConfirm(v === true)}
                  />
                  <Label htmlFor="install-confirm" className="font-normal">
                    {t('master.physicalDeviceInventory.installConfirmLabel')}
                  </Label>
                </div>
                <Button
                  size="sm"
                  disabled={submitting || !installVehicleId || !installConfirm}
                  onClick={() => void handleInstall()}
                >
                  {t('master.physicalDeviceInventory.installSubmit')}
                </Button>
              </div>
            )}
          </section>
        </>
      )}
      </div>
    </DetailDrawer>
  );
}