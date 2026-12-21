import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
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
import { useLanguage } from '../../i18n/LanguageContext';
import { api } from '../../lib/api';
import { getStoredUser } from '../../lib/auth';
import type { PhysicalDeviceDetailDto } from '../../lib/physical-device-inventory.types';
import { PhysicalDeviceIntelligencePanel } from './PhysicalDeviceIntelligencePanel';
import { PdiVehicleInstallTypeahead } from './PdiVehicleInstallTypeahead';

function pdiAuditEventLabel(t: (key: string) => string, eventKind: string): string {
  const key = `master.physicalDeviceInventory.audit.${eventKind}`;
  const label = t(key);
  return label === key ? eventKind : label;
}

function pdiAssignmentKindLabel(t: (key: string) => string, kind: string): string {
  const key = `master.physicalDeviceInventory.assignment.${kind}`;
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
}

export function PhysicalDeviceDetailDrawer({
  deviceId,
  open,
  onOpenChange,
  onUpdated,
  returnFocusRef,
  onNavigateView,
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

  return (
    <DetailDrawer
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
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
          {t('common.cancel')}
        </Button>
      }
    >
      {loading || !detail ? (
        <SkeletonCard className="h-56" />
      ) : (
        <div className="space-y-6 text-sm">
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
                  {detail.ownerOrganization?.displayName ??
                    (detail.ownerOrganizationId
                      ? detail.ownerOrganizationId
                      : t('master.physicalDeviceInventory.ownerPlatform'))}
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
                  <dd>{detail.assignedOrganization.displayName}</dd>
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
                <ul className="max-h-40 space-y-2 overflow-y-auto text-xs text-muted-foreground">
                  {detail.assignmentHistory.length === 0 ? (
                    <li>—</li>
                  ) : (
                    detail.assignmentHistory.map((row) => (
                      <li key={row.id}>
                        <span className="font-medium text-foreground">
                          {pdiAssignmentKindLabel(t, row.assignmentKind)}
                        </span>
                        {' · '}
                        {row.vehicle?.displayLabel ?? row.vehicleId ?? '—'}
                        {' · '}
                        {new Date(row.effectiveFrom).toLocaleString(locale)}
                      </li>
                    ))
                  )}
                </ul>
              </TabsContent>
              <TabsContent value="audit" className="mt-3">
                <ul className="max-h-40 space-y-2 overflow-y-auto text-xs text-muted-foreground">
                  {detail.auditHistory.map((e) => (
                    <li key={e.id}>
                      <span className="font-medium text-foreground">
                        {pdiAuditEventLabel(t, e.eventKind)}
                      </span>
                      {' · '}
                      {new Date(e.createdAt).toLocaleString(locale)}
                    </li>
                  ))}
                </ul>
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
        </div>
      )}
    </DetailDrawer>
  );
}