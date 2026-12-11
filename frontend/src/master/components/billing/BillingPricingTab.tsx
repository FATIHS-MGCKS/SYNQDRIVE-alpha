import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLanguage } from '../../../i18n/LanguageContext';
import { api } from '../../../lib/api';
import type {
  AdminBillingCatalogProductDto,
  AdminBillingPriceSimulationDto,
  AdminBillingPriceTierDto,
  AdminBillingPriceVersionDto,
  AdminBillingPriceVersionUsageDto,
  AdminBillingPricebookDto,
  AdminStripeCatalogMappingDto,
  AdminStripeCatalogMappingStatusDto,
} from '../../types/admin-billing.types';
import { ConfirmDialog, StatusChip } from '../../../components/patterns';
import { EmptyState, ErrorState, SkeletonCard } from '../../../components/patterns/states';
import {
  formatDateDe,
  formatMoneyCents,
  formatTierRange,
} from './admin-billing.utils';
import { BillingPublishModal, type BillingPublishConfirmOptions } from './BillingPublishModal';
import { MasterPricingSubTabBar } from './MasterPricingSubTabBar';
import {
  addonCatalogProducts,
  baseCatalogProducts,
  catalogProductRoleKey,
  catalogProductStatusKey,
  centsToEuroInput,
  isPublishedVersionEditable,
  parseEuroInput,
  priceVersionDisplayStatusKey,
  priceVersionDisplayStatusTone,
  pricingModelKey,
  resolvePriceVersionDisplayStatus,
  resolveStripeCatalogErrorKey,
  tierModeKey,
  tierValidationIssueKey,
  validateTierRows,
  type PriceVersionDisplayStatus,
} from './master-pricing.utils';
import {
  isCatalogVersionMappable,
  isStripeModeRuntimeAligned,
  stripeMappingStatusTone,
} from './master-pricing-stripe-admission';
import {
  MASTER_BILLING_PRICING_TABS,
  parseMasterBillingSubTab,
  type MasterBillingPricingTab,
} from './master-billing-navigation';
import {
  applyServerSnapshotToForm,
  arePricebookDraftFormsEqual,
  clonePricebookDraftForm,
  draftFormFromVersion,
  toSaveDraftBody,
  type PricebookDraftForm,
  type PricebookMutationCapabilitiesDto,
} from './master-pricebook-draft-model';
import { saveDraftPriceVersionComposite } from './master-pricebook-save-draft';

interface BillingPricingTabProps {
  refreshToken?: number;
  activeSubTab?: string | null;
  /** Deep-link from Product Management (`masterBillingProductKey`). */
  focusProductKey?: string | null;
  onSubTabChange?: (tab: MasterBillingPricingTab) => void;
}

export function BillingPricingTab({
  refreshToken = 0,
  activeSubTab,
  focusProductKey,
  onSubTabChange,
}: BillingPricingTabProps) {
  const { t } = useLanguage();
  const pricingTab = parseMasterBillingSubTab(
    activeSubTab,
    MASTER_BILLING_PRICING_TABS.map((tab) => tab.id),
    'products',
  );

  const [catalogProducts, setCatalogProducts] = useState<AdminBillingCatalogProductDto[]>([]);
  const [pricebooks, setPricebooks] = useState<AdminBillingPricebookDto[]>([]);
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminBillingPricebookDto | null>(null);
  const [versions, setVersions] = useState<AdminBillingPriceVersionDto[]>([]);
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(null);
  const [draftTiers, setDraftTiers] = useState<AdminBillingPriceTierDto[]>([]);
  const [draftForm, setDraftForm] = useState<PricebookDraftForm | null>(null);
  const [mutationCapabilities, setMutationCapabilities] =
    useState<PricebookMutationCapabilitiesDto | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [newBookName, setNewBookName] = useState('');
  const [newBookProductKey, setNewBookProductKey] = useState('RENTAL');

  const [vehicleCount, setVehicleCount] = useState(10);
  const [discountPercent, setDiscountPercent] = useState('');
  const [simulation, setSimulation] = useState<AdminBillingPriceSimulationDto | null>(null);
  const [simulationLoading, setSimulationLoading] = useState(false);

  const [stripeTestStatus, setStripeTestStatus] = useState<AdminStripeCatalogMappingStatusDto | null>(
    null,
  );
  const [stripeLiveStatus, setStripeLiveStatus] = useState<AdminStripeCatalogMappingStatusDto | null>(
    null,
  );
  const [stripeLoading, setStripeLoading] = useState(false);
  const [stripeProductId, setStripeProductId] = useState('');
  const [stripePriceId, setStripePriceId] = useState('');
  const [stripeMode, setStripeMode] = useState<'TEST' | 'LIVE'>('TEST');
  const [stripeMessage, setStripeMessage] = useState<string | null>(null);
  const [draftBaseline, setDraftBaseline] = useState<PricebookDraftForm | null>(null);
  const [versionUsage, setVersionUsage] = useState<AdminBillingPriceVersionUsageDto | null>(null);
  const [dirtyNavOpen, setDirtyNavOpen] = useState(false);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [cancelScheduleConfirmOpen, setCancelScheduleConfirmOpen] = useState(false);
  const [bookCatalogMappings, setBookCatalogMappings] = useState<AdminStripeCatalogMappingDto[]>(
    [],
  );
  const dirtyNavActionRef = useRef<(() => void) | null>(null);

  const baseProducts = useMemo(() => baseCatalogProducts(catalogProducts), [catalogProducts]);
  const addonProducts = useMemo(() => addonCatalogProducts(catalogProducts), [catalogProducts]);
  const creatableProducts = useMemo(
    () => baseProducts.filter((product) => product.status === 'ACTIVE'),
    [baseProducts],
  );

  const selectedVersion = versions.find((version) => version.id === selectedVersionId) ?? null;
  const isDraft = isPublishedVersionEditable(selectedVersion ?? { status: 'ARCHIVED' });
  const tierIssues = validateTierRows(draftTiers);
  const displayStatus = selectedVersion
    ? resolvePriceVersionDisplayStatus(selectedVersion)
    : null;
  const selectedVersionLabel =
    selectedVersion?.versionLabel?.trim() ||
    (selectedVersion ? `v${selectedVersion.versionNumber}` : '');
  const isDraftDirty =
    Boolean(isDraft && draftForm && draftBaseline) &&
    !arePricebookDraftFormsEqual(draftForm!, draftBaseline!);
  const canDeleteDraft =
    Boolean(versionUsage?.deletion?.eligible) &&
    Boolean(mutationCapabilities?.draftDeleteHttp) &&
    selectedVersion?.status === 'DRAFT';
  const canCancelScheduled = displayStatus === 'SCHEDULED';
  const stripeRuntimeMode =
    stripeTestStatus?.runtimeStripeMode ?? stripeLiveStatus?.runtimeStripeMode ?? null;
  const selectedVersionDisplayStatus: PriceVersionDisplayStatus = selectedVersion
    ? resolvePriceVersionDisplayStatus(selectedVersion)
    : 'DRAFT';

  const stripeMappingStatusLabel = (status: string | null | undefined) => {
    switch (status) {
      case 'SYNCED':
        return t('master.billing.pricing.stripe.mappingStatus.synced');
      case 'PENDING':
        return t('master.billing.pricing.stripe.mappingStatus.pending');
      case 'FAILED':
        return t('master.billing.pricing.stripe.mappingStatus.failed');
      case 'DISABLED':
        return t('master.billing.pricing.stripe.mappingStatus.disabled');
      default:
        return t('master.billing.pricing.stripe.mappingStatus.none');
    }
  };

  const applyVersionToEditor = useCallback((version: AdminBillingPriceVersionDto) => {
    const tiers = version.tiers ?? [];
    const form = draftFormFromVersion(version, tiers);
    setDraftTiers(tiers);
    setDraftForm(form);
    setDraftBaseline(clonePricebookDraftForm(form));
  }, []);

  const loadCatalog = useCallback(async () => {
    const products = (await api.billing.catalogProducts()) as AdminBillingCatalogProductDto[];
    setCatalogProducts(products);
    return products;
  }, []);

  const loadBooks = useCallback(async () => {
    const books = (await api.billing.pricebooks()) as AdminBillingPricebookDto[];
    setPricebooks(books);
    return books;
  }, []);

  const loadDetail = useCallback(async (bookId: string) => {
    setDetailLoading(true);
    try {
      const [book, versionList] = await Promise.all([
        api.billing.pricebook(bookId),
        api.billing.pricebookVersions(bookId),
      ]);
      setDetail(book as AdminBillingPricebookDto);
      const vlist = versionList as AdminBillingPriceVersionDto[];
      setVersions(vlist);
      setSelectedVersionId((current) => {
        if (current && vlist.some((version) => version.id === current)) {
          const resolved = vlist.find((version) => version.id === current)!;
          applyVersionToEditor(resolved);
          return current;
        }
        if (current) {
          setDraftTiers([]);
          setDraftForm(null);
          setDraftBaseline(null);
          return null;
        }
        const sorted = [...vlist].sort((a, b) => b.versionNumber - a.versionNumber);
        const resolved = sorted[0];
        if (resolved) {
          applyVersionToEditor(resolved);
          return resolved.id;
        }
        setDraftTiers([]);
        setDraftForm(null);
        setDraftBaseline(null);
        return null;
      });
    } finally {
      setDetailLoading(false);
    }
  }, [applyVersionToEditor]);

  const loadStripeStatus = useCallback(async (versionId: string) => {
    setStripeLoading(true);
    try {
      const [testStatus, liveStatus] = await Promise.all([
        api.billing.stripeCatalogMappingStatus(versionId, 'TEST'),
        api.billing.stripeCatalogMappingStatus(versionId, 'LIVE'),
      ]);
      setStripeTestStatus(testStatus as AdminStripeCatalogMappingStatusDto);
      setStripeLiveStatus(liveStatus as AdminStripeCatalogMappingStatusDto);
    } catch (e) {
      const key = resolveStripeCatalogErrorKey(e);
      setStripeMessage(key ? t(key) : e instanceof Error ? e.message : String(e));
    } finally {
      setStripeLoading(false);
    }
  }, []);

  const loadMutationCapabilities = useCallback(async () => {
    try {
      const capabilities = await api.billing.pricebookMutationCapabilities();
      setMutationCapabilities(capabilities);
    } catch {
      setMutationCapabilities(null);
    }
  }, []);

  const reloadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [products, books] = await Promise.all([loadCatalog(), loadBooks()]);
      await loadMutationCapabilities();
      setSelectedBookId((current) => {
        if (current && books.some((book) => book.id === current)) return current;
        const defaultBook =
          books.find((book) => book.isDefault) ??
          products.flatMap((product) => product.priceBooks)[0] ??
          books[0];
        return defaultBook?.id ?? null;
      });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [loadBooks, loadCatalog, loadMutationCapabilities]);

  useEffect(() => {
    void reloadAll();
  }, [reloadAll, refreshToken]);

  useEffect(() => {
    if (!focusProductKey || pricebooks.length === 0) return;
    const match = pricebooks.find((book) => book.productKey === focusProductKey);
    if (match) setSelectedBookId(match.id);
  }, [focusProductKey, pricebooks]);

  useEffect(() => {
    if (!focusProductKey || pricebooks.length === 0) return;
    const match = pricebooks.find((book) => book.productKey === focusProductKey);
    if (match) setSelectedBookId(match.id);
  }, [focusProductKey, pricebooks]);

  useEffect(() => {
    if (selectedBookId) void loadDetail(selectedBookId);
  }, [selectedBookId, loadDetail, refreshToken]);

  useEffect(() => {
    if (pricingTab === 'stripe' && selectedVersionId) {
      void loadStripeStatus(selectedVersionId);
    }
  }, [pricingTab, selectedVersionId, loadStripeStatus, refreshToken]);

  useEffect(() => {
    if (pricingTab !== 'stripe' || !selectedBookId) {
      setBookCatalogMappings([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const rows = (await api.billing.stripeCatalogMappings({
          priceBookId: selectedBookId,
          includeDisabled: true,
        })) as AdminStripeCatalogMappingDto[];
        if (!cancelled) setBookCatalogMappings(Array.isArray(rows) ? rows : []);
      } catch {
        if (!cancelled) setBookCatalogMappings([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pricingTab, selectedBookId, refreshToken, stripeMessage]);

  useEffect(() => {
    if (!selectedVersionId) {
      setVersionUsage(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const usage = (await api.billing.priceVersionUsage(
          selectedVersionId,
        )) as AdminBillingPriceVersionUsageDto;
        if (!cancelled) setVersionUsage(usage);
      } catch {
        if (!cancelled) setVersionUsage(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedVersionId, refreshToken]);

  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!isDraftDirty) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDraftDirty]);

  useEffect(() => {
    if (creatableProducts.length > 0 && !creatableProducts.some((product) => product.key === newBookProductKey)) {
      setNewBookProductKey(creatableProducts[0].key);
    }
  }, [creatableProducts, newBookProductKey]);

  const runWithDirtyGuard = (action: () => void) => {
    if (isDraftDirty) {
      dirtyNavActionRef.current = action;
      setDirtyNavOpen(true);
      return;
    }
    action();
  };

  const selectVersion = (versionId: string) => {
    if (versionId === selectedVersionId) return;
    runWithDirtyGuard(() => {
      setSelectedVersionId(versionId);
      const version = versions.find((entry) => entry.id === versionId);
      if (version) {
        applyVersionToEditor(version);
      } else {
        setDraftTiers([]);
        setDraftForm(null);
        setDraftBaseline(null);
      }
      setSaveNotice(null);
      setSimulation(null);
      setStripeMessage(null);
    });
  };

  const requestSelectBook = (bookId: string) => {
    if (bookId === selectedBookId) return;
    runWithDirtyGuard(() => setSelectedBookId(bookId));
  };

  const handlePricingSubTabChange = (tab: MasterBillingPricingTab) => {
    if (tab === pricingTab) return;
    runWithDirtyGuard(() => onSubTabChange?.(tab));
  };

  const syncDraftTiers = (nextTiers: AdminBillingPriceTierDto[]) => {
    setDraftTiers(nextTiers);
    setDraftForm((prev) => (prev ? { ...prev, tiers: nextTiers } : prev));
  };

  const updateTierField = (
    index: number,
    field: keyof AdminBillingPriceTierDto,
    value: number | null,
  ) => {
    setDraftTiers((prev) => {
      const next = prev.map((tier, i) => (i === index ? { ...tier, [field]: value } : tier));
      setDraftForm((form) => (form ? { ...form, tiers: next } : form));
      return next;
    });
  };

  const updateTierEuroPrice = (index: number, euroValue: string) => {
    updateTierField(index, 'unitPriceCents', parseEuroInput(euroValue));
  };

  const addTier = () => {
    const last = draftTiers[draftTiers.length - 1];
    const nextMin = last ? (last.maxVehicles ?? last.minVehicles) + 1 : 1;
    setDraftTiers((prev) => {
      const next = [
        ...prev,
        {
          id: `new-${Date.now()}`,
          minVehicles: nextMin,
          maxVehicles: null,
          unitPriceCents: null,
          sortOrder: prev.length,
        },
      ];
      setDraftForm((form) => (form ? { ...form, tiers: next } : form));
      return next;
    });
  };

  const removeTier = (index: number) => {
    setDraftTiers((prev) => {
      const next = prev.filter((_, i) => i !== index);
      setDraftForm((form) => (form ? { ...form, tiers: next } : form));
      return next;
    });
  };

  const saveDraftComposite = async () => {
    if (!selectedVersionId || !isDraft || !draftForm) return;
    if (mutationCapabilities && !mutationCapabilities.compositeSaveDraft) {
      setError(t('master.billing.pricing.saveDraft.capabilityBlocked'));
      return;
    }
    setSaving(true);
    setError(null);
    setSaveNotice(null);
    try {
      const outcome = await saveDraftPriceVersionComposite(
        selectedVersionId,
        toSaveDraftBody(draftForm),
      );
      if (outcome.kind === 'success') {
        const tiers = outcome.version.tiers ?? draftForm.tiers;
        const savedForm = draftFormFromVersion(outcome.version, tiers);
        setDraftTiers(tiers);
        setDraftForm(savedForm);
        setDraftBaseline(clonePricebookDraftForm(savedForm));
        if (selectedBookId) await loadDetail(selectedBookId);
        return;
      }
      if (outcome.kind === 'revision_required') {
        setError(t('master.billing.pricing.saveDraft.revisionRequired'));
        if (selectedBookId) await loadDetail(selectedBookId);
        return;
      }
      if (outcome.kind === 'stale_revision') {
        if (outcome.serverSnapshot) {
          const merged = applyServerSnapshotToForm(outcome.serverSnapshot);
          setDraftForm(merged);
          setDraftTiers(merged.tiers);
        }
        setSaveNotice(t('master.billing.pricing.saveDraft.staleRevision'));
        return;
      }
      setError(outcome.message);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const createDraft = async () => {
    if (!selectedBookId) return;
    setSaving(true);
    setError(null);
    try {
      await api.billing.createPriceVersion(selectedBookId, {
        versionLabel: `Entwurf v${versions.length + 1}`,
      });
      await loadDetail(selectedBookId);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const duplicatePublished = async () => {
    if (!selectedBookId) return;
      const published = versions.find((version) => version.status === 'ACTIVE');
    if (!published) return;
    setSaving(true);
    setError(null);
    try {
      await api.billing.duplicatePriceVersion(published.id);
      await loadDetail(selectedBookId);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async (options: BillingPublishConfirmOptions) => {
    if (!selectedVersionId) return;
    setSaving(true);
    setError(null);
    try {
      await api.billing.publishPriceVersion(selectedVersionId, {
        allowUnpriced: options.allowUnpriced,
        ...(options.effectiveFrom ? { effectiveFrom: options.effectiveFrom } : {}),
      });
      setPublishOpen(false);
      if (selectedBookId) await loadDetail(selectedBookId);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleCancelScheduled = async () => {
    if (!selectedVersionId || !canCancelScheduled) return;
    setSaving(true);
    setError(null);
    try {
      await api.billing.cancelScheduledPriceVersion(selectedVersionId);
      setCancelScheduleConfirmOpen(false);
      if (selectedBookId) await loadDetail(selectedBookId);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const retryStripeMapping = async (mappingId: string) => {
    setStripeLoading(true);
    setStripeMessage(null);
    try {
      await api.billing.syncStripeCatalogMapping(mappingId);
      setStripeMessage(t('master.billing.pricing.stripe.retrySync'));
      if (selectedVersionId) await loadStripeStatus(selectedVersionId);
    } catch (e) {
      const key = resolveStripeCatalogErrorKey(e);
      setStripeMessage(key ? t(key) : e instanceof Error ? e.message : String(e));
    } finally {
      setStripeLoading(false);
    }
  };

  const handleArchive = async () => {
    if (!selectedVersionId || (selectedVersion?.usageCount ?? 0) > 0) return;
    setSaving(true);
    setError(null);
    try {
      await api.billing.archivePriceVersion(selectedVersionId);
      setArchiveConfirmOpen(false);
      setDraftBaseline(null);
      if (selectedBookId) await loadDetail(selectedBookId);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDraft = async () => {
    if (!selectedVersionId || !canDeleteDraft) return;
    setSaving(true);
    setError(null);
    try {
      await api.billing.deleteDraftPriceVersion(selectedVersionId);
      setDeleteConfirmOpen(false);
      setSelectedVersionId(null);
      setDraftTiers([]);
      setDraftForm(null);
      setDraftBaseline(null);
      setVersionUsage(null);
      if (selectedBookId) await loadDetail(selectedBookId);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleCreatePricebook = async () => {
    if (!newBookName.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const book = (await api.billing.createPricebook({
        name: newBookName.trim(),
        productKey: newBookProductKey,
        currency: 'EUR',
        isDefault: pricebooks.length === 0,
      })) as AdminBillingPricebookDto;
      setCreateOpen(false);
      setNewBookName('');
      await reloadAll();
      setSelectedBookId(book.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const runSimulation = async () => {
    if (!selectedVersionId) return;
    setSimulationLoading(true);
    setError(null);
    try {
      const discountPercentBps = discountPercent
        ? Math.round(Number(discountPercent.replace(',', '.')) * 100)
        : undefined;
      const result = (await api.billing.simulatePriceVersion(selectedVersionId, {
        vehicleCount,
        discountPercentBps,
      })) as AdminBillingPriceSimulationDto;
      setSimulation(result);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSimulationLoading(false);
    }
  };

  const connectStripeMapping = async () => {
    if (!selectedVersionId || !stripeProductId.trim() || !stripePriceId.trim()) return;
    setStripeLoading(true);
    setStripeMessage(null);
    try {
      await api.billing.connectStripeCatalogMapping(selectedVersionId, {
        stripeMode,
        stripeProductId: stripeProductId.trim(),
        stripePriceId: stripePriceId.trim(),
      });
      setStripeMessage(t('master.billing.pricing.stripe.mappingSaved'));
      await loadStripeStatus(selectedVersionId);
    } catch (e) {
      const key = resolveStripeCatalogErrorKey(e);
      setStripeMessage(key ? t(key) : e instanceof Error ? e.message : String(e));
    } finally {
      setStripeLoading(false);
    }
  };

  const validateStripeMapping = async (mappingId: string) => {
    setStripeLoading(true);
    setStripeMessage(null);
    try {
      await api.billing.validateStripeCatalogMapping(mappingId);
      setStripeMessage(t('master.billing.pricing.stripe.mappingValidated'));
      if (selectedVersionId) await loadStripeStatus(selectedVersionId);
    } catch (e) {
      const key = resolveStripeCatalogErrorKey(e);
      setStripeMessage(key ? t(key) : e instanceof Error ? e.message : String(e));
    } finally {
      setStripeLoading(false);
    }
  };

  const createStripeCatalog = async (mode: 'TEST' | 'LIVE') => {
    if (!selectedVersionId) return;
    setStripeLoading(true);
    setStripeMessage(null);
    try {
      await api.billing.syncStripePriceVersion(selectedVersionId, { stripeMode: mode });
      setStripeMessage(
        t('master.billing.pricing.stripe.catalogCreated', {
          mode:
            mode === 'TEST'
              ? t('master.billing.pricing.stripe.modeTest')
              : t('master.billing.pricing.stripe.modeLive'),
        }),
      );
      await loadStripeStatus(selectedVersionId);
    } catch (e) {
      const key = resolveStripeCatalogErrorKey(e);
      setStripeMessage(key ? t(key) : e instanceof Error ? e.message : String(e));
    } finally {
      setStripeLoading(false);
    }
  };

  const renderBookPicker = () => (
    <div className="surface-premium p-4 space-y-2">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-semibold">{t('master.billing.pricing.bookPicker.title')}</h3>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="text-[10px] font-semibold text-[var(--brand)]"
        >
          {t('master.billing.pricing.bookPicker.new')}
        </button>
      </div>
      {pricebooks.length === 0 ? (
        <EmptyState compact title={t('master.billing.pricing.bookPicker.empty')} />
      ) : (
        pricebooks.map((book) => (
          <button
            key={book.id}
            type="button"
            onClick={() => requestSelectBook(book.id)}
            className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-colors ${
              selectedBookId === book.id
                ? 'bg-[var(--brand-soft)] text-[var(--brand)] font-semibold'
                : 'hover:bg-muted/40 text-foreground'
            }`}
          >
            <div>{book.name}</div>
            <div className="text-[10px] text-muted-foreground mt-0.5">
              {book.productKey} · {book.currency}
              {book.isDefault ? ` · ${t('master.billing.pricing.bookPicker.defaultBadge')}` : ''}
            </div>
          </button>
        ))
      )}
    </div>
  );

  const renderProductsTab = () => (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_260px] gap-4">
      <div className="space-y-4">
        <section className="surface-premium p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold">{t('master.billing.pricing.products.basePlans.title')}</h3>
            <p className="text-[11px] text-muted-foreground mt-1">
              {t('master.billing.pricing.products.basePlans.description')}
            </p>
          </div>
          <div className="overflow-x-auto rounded-xl border border-border/60">
            <table className="w-full min-w-[720px]">
              <thead>
                <tr className="bg-muted/40">
                  {(
                    [
                      t('master.billing.pricing.table.product'),
                      t('master.billing.pricing.table.role'),
                      t('master.billing.pricing.table.status'),
                      t('master.billing.pricing.table.pricebooks'),
                      t('master.billing.pricing.table.usage'),
                    ] as const
                  ).map((header) => (
                    <th
                      key={header}
                      className="text-left px-3 py-2 text-[10px] font-semibold uppercase text-muted-foreground"
                    >
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {baseProducts.map((product) => (
                  <tr key={product.id} className="border-t border-border/50">
                    <td className="px-3 py-2 text-xs font-medium">{product.name}</td>
                    <td className="px-3 py-2 text-xs">{t(catalogProductRoleKey(product.productRole))}</td>
                    <td className="px-3 py-2 text-xs">{t(catalogProductStatusKey(product.status))}</td>
                    <td className="px-3 py-2 text-xs tabular-nums">{product.priceBookCount}</td>
                    <td className="px-3 py-2 text-xs tabular-nums">{product.subscriptionItemCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="surface-premium p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold">{t('master.billing.pricing.products.addons.title')}</h3>
            <p className="text-[11px] text-muted-foreground mt-1">
              {t('master.billing.pricing.products.addons.description')}
            </p>
          </div>
          <div className="overflow-x-auto rounded-xl border border-border/60">
            <table className="w-full min-w-[720px]">
              <thead>
                <tr className="bg-muted/40">
                  {(
                    [
                      t('master.billing.pricing.table.addon'),
                      t('master.billing.pricing.table.status'),
                      t('master.billing.pricing.table.usage'),
                    ] as const
                  ).map((header) => (
                    <th
                      key={header}
                      className="text-left px-3 py-2 text-[10px] font-semibold uppercase text-muted-foreground"
                    >
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {addonProducts.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-3 py-4 text-xs text-muted-foreground">
                      {t('master.billing.pricing.products.addons.empty')}
                    </td>
                  </tr>
                ) : (
                  addonProducts.map((product) => (
                    <tr key={product.id} className="border-t border-border/50">
                      <td className="px-3 py-2 text-xs font-medium">{product.name}</td>
                      <td className="px-3 py-2 text-xs">{t(catalogProductStatusKey(product.status))}</td>
                      <td className="px-3 py-2 text-xs tabular-nums">{product.subscriptionItemCount}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      {renderBookPicker()}
    </div>
  );

  const renderVersionsTab = () => (
    <div className="grid grid-cols-1 xl:grid-cols-[260px_minmax(0,1fr)] gap-4">
      {renderBookPicker()}
      <div className="surface-premium p-5 space-y-4">
        {detailLoading || !detail ? (
          <SkeletonCard className="h-80" />
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-[15px] font-semibold">{detail.name}</h3>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {detail.billingModel} · {detail.interval} · {detail.currency}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void createDraft()}
                  disabled={saving}
                  className="px-3 py-1.5 rounded-lg text-[11px] font-semibold border border-border/70 hover:bg-muted/40"
                >
                  {t('master.billing.pricing.versions.newDraft')}
                </button>
                <button
                  type="button"
                  onClick={() => void duplicatePublished()}
                  disabled={saving || !versions.some((version) => version.status === 'ACTIVE')}
                  className="px-3 py-1.5 rounded-lg text-[11px] font-semibold border border-border/70 hover:bg-muted/40"
                >
                  {t('master.billing.pricing.versions.duplicatePublished')}
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-border/60">
              <table className="w-full min-w-[900px]">
                <thead>
                  <tr className="bg-muted/40">
                    {[
                      t('master.billing.pricing.versions.table.version'),
                      t('master.billing.pricing.versions.table.status'),
                      t('master.billing.pricing.versions.table.effectiveFrom'),
                      t('master.billing.pricing.versions.table.currency'),
                      t('master.billing.pricing.versions.table.interval'),
                      t('master.billing.pricing.versions.table.model'),
                      t('master.billing.pricing.versions.table.usage'),
                      '',
                    ].map((header) => (
                      <th
                        key={header}
                        className="text-left px-3 py-2 text-[10px] font-semibold uppercase text-muted-foreground"
                      >
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {versions.map((version) => {
                    const status = resolvePriceVersionDisplayStatus(version);
                    return (
                      <tr key={version.id} className="border-t border-border/50">
                        <td className="px-3 py-2 text-xs font-medium">
                          {version.versionLabel ?? `v${version.versionNumber}`}
                        </td>
                        <td className="px-3 py-2 text-xs">
                          <span className={`px-2 py-0.5 rounded ${priceVersionDisplayStatusTone(status)}`}>
                            {t(priceVersionDisplayStatusKey(status))}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-xs">{formatDateDe(version.effectiveFrom)}</td>
                        <td className="px-3 py-2 text-xs">{detail.currency}</td>
                        <td className="px-3 py-2 text-xs">{detail.interval}</td>
                        <td className="px-3 py-2 text-xs">{t(tierModeKey(version.tierMode))}</td>
                        <td className="px-3 py-2 text-xs tabular-nums">{version.usageCount ?? 0}</td>
                        <td className="px-3 py-2 text-xs">
                          <button
                            type="button"
                            onClick={() => selectVersion(version.id)}
                            className="text-[var(--brand)] font-semibold"
                          >
                            {t('master.billing.pricing.versions.selectRow')}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {selectedVersion && (
              <p className="text-[11px] text-muted-foreground">
                {t('master.billing.pricing.versions.selectedSummary', {
                  label: selectedVersion.versionLabel ?? `v${selectedVersion.versionNumber}`,
                  status: displayStatus ? t(priceVersionDisplayStatusKey(displayStatus)) : '—',
                  usage: selectedVersion.usageCount ?? 0,
                })}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );

  const renderTiersTab = () => (
    <div className="grid grid-cols-1 xl:grid-cols-[260px_minmax(0,1fr)] gap-4">
      {renderBookPicker()}
      <div className="surface-premium p-5 space-y-4">
        {detailLoading || !detail ? (
          <SkeletonCard className="h-80" />
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {versions.map((version) => (
                <button
                  key={version.id}
                  type="button"
                  onClick={() => selectVersion(version.id)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold ${
                    selectedVersionId === version.id
                      ? 'bg-[var(--brand-soft)] text-[var(--brand)]'
                      : 'bg-muted/40 text-muted-foreground'
                  }`}
                >
                  {version.versionLabel ?? `v${version.versionNumber}`} ·{' '}
                  {t(priceVersionDisplayStatusKey(resolvePriceVersionDisplayStatus(version)))}
                </button>
              ))}
            </div>

            {mutationCapabilities && !mutationCapabilities.compositeSaveDraft ? (
              <p className="text-[11px] sq-tone-warning px-2 py-1 rounded">
                {t('master.billing.pricing.saveDraft.capabilityBlocked')}
              </p>
            ) : null}

            {saveNotice ? (
              <p className="text-[11px] sq-tone-warning px-2 py-1 rounded">{saveNotice}</p>
            ) : null}

            {isDraft && draftForm ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <label className="text-xs space-y-1">
                  <span className="text-muted-foreground">
                    {t('master.billing.pricing.draft.versionLabel')}
                  </span>
                  <input
                    type="text"
                    value={draftForm.versionLabel}
                    onChange={(event) =>
                      setDraftForm((prev) =>
                        prev ? { ...prev, versionLabel: event.target.value } : prev,
                      )
                    }
                    className="w-full px-2 py-1.5 rounded border border-border/70 text-xs"
                  />
                </label>
                <label className="text-xs space-y-1">
                  <span className="text-muted-foreground">
                    {t('master.billing.pricing.draft.effectiveFrom')}
                  </span>
                  <div className="flex gap-2">
                    <input
                      type="datetime-local"
                      value={
                        draftForm.effectiveFrom
                          ? draftForm.effectiveFrom.slice(0, 16)
                          : ''
                      }
                      onChange={(event) =>
                        setDraftForm((prev) =>
                          prev
                            ? {
                                ...prev,
                                effectiveFrom: event.target.value
                                  ? new Date(event.target.value).toISOString()
                                  : null,
                              }
                            : prev,
                        )
                      }
                      className="flex-1 px-2 py-1.5 rounded border border-border/70 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDraftForm((prev) => (prev ? { ...prev, effectiveFrom: null } : prev))
                      }
                      className="px-2 py-1 rounded border border-border/70 text-[10px]"
                    >
                      {t('master.billing.pricing.draft.clearEffectiveFrom')}
                    </button>
                  </div>
                </label>
              </div>
            ) : null}

            {selectedVersion && (
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span>
                  {t('master.billing.pricing.tier.modelLabel')}:{' '}
                  <strong className="text-foreground">
                    {t(tierModeKey(draftForm?.tierMode ?? selectedVersion.tierMode))}
                  </strong>
                </span>
                {isDraft && draftForm ? (
                  <select
                    value={draftForm.tierMode}
                    onChange={(event) => {
                      const tierMode = event.target.value as 'VOLUME' | 'GRADUATED';
                      setDraftForm((prev) => (prev ? { ...prev, tierMode } : prev));
                    }}
                    className="px-2 py-1 rounded border border-border/70 text-xs"
                  >
                    <option value="VOLUME">{t('master.billing.pricing.tier.mode.volume')}</option>
                    <option value="GRADUATED">{t('master.billing.pricing.tier.mode.graduated')}</option>
                  </select>
                ) : null}
                {!isDraft ? (
                  <span className="sq-tone-warning px-2 py-0.5 rounded">
                    {t('master.billing.pricing.tier.readOnlyPublished')}
                  </span>
                ) : null}
              </div>
            )}

            {tierIssues.length > 0 && (
              <div className="rounded-xl border border-border/70 bg-muted/20 p-3 space-y-1">
                {tierIssues.map((issue, index) => (
                  <p key={`${issue.tierIndex}-${issue.kind}-${index}`} className="text-[11px] sq-tone-warning px-2 py-0.5 rounded">
                    {t('master.billing.pricing.tier.issue.row', {
                      index: issue.tierIndex + 1,
                      detail: t(tierValidationIssueKey(issue.kind)),
                    })}
                  </p>
                ))}
              </div>
            )}

            <div className="overflow-x-auto rounded-xl border border-border/60 -mx-1 px-1">
              <table className="w-full min-w-[720px]">
                <thead>
                  <tr className="bg-muted/40">
                    {[
                      t('master.billing.pricing.tier.min'),
                      t('master.billing.pricing.tier.max'),
                      t('master.billing.pricing.tier.price'),
                      '',
                    ].map((header) => (
                      <th
                        key={header || 'actions'}
                        className={`text-left px-3 py-2 text-[10px] font-semibold uppercase text-muted-foreground ${
                          header === t('master.billing.pricing.tier.min')
                            ? 'sticky left-0 z-10 bg-muted/40'
                            : ''
                        }`}
                      >
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {draftTiers.map((tier, index) => {
                    const rowIssues = tierIssues.filter((issue) => issue.tierIndex === index);
                    return (
                      <tr
                        key={tier.id}
                        className={`border-t border-border/50 ${rowIssues.length ? 'bg-[var(--brand-soft)]/20' : ''}`}
                      >
                        <td className="px-3 py-2 sticky left-0 z-10 bg-background">
                          <input
                            type="number"
                            disabled={!isDraft}
                            value={tier.minVehicles}
                            onChange={(event) =>
                              updateTierField(index, 'minVehicles', Number(event.target.value))
                            }
                            className="w-16 min-h-11 px-2 py-2 rounded border border-border/70 text-xs"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            disabled={!isDraft}
                            value={tier.maxVehicles ?? ''}
                            placeholder="∞"
                            onChange={(event) =>
                              updateTierField(
                                index,
                                'maxVehicles',
                                event.target.value ? Number(event.target.value) : null,
                              )
                            }
                            className="w-16 min-h-11 px-2 py-2 rounded border border-border/70 text-xs"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="text"
                            inputMode="decimal"
                            disabled={!isDraft}
                            value={centsToEuroInput(tier.unitPriceCents)}
                            placeholder="—"
                            onChange={(event) => updateTierEuroPrice(index, event.target.value)}
                            className="w-28 min-h-11 px-2 py-2 rounded border border-border/70 text-xs"
                          />
                          {tier.unitPriceCents != null && (
                            <span className="text-[10px] text-muted-foreground ml-1">
                              {formatMoneyCents(tier.unitPriceCents, detail.currency)}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          {isDraft ? (
                            <button
                              type="button"
                              onClick={() => removeTier(index)}
                              className="min-h-11 px-2 text-[11px] text-muted-foreground hover:text-foreground"
                            >
                              {t('master.billing.pricing.tier.remove')}
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <p className="text-[11px] text-muted-foreground">
              {t('master.billing.pricing.tier.rangeHint')}
            </p>

            <div className="flex flex-wrap gap-2">
              {isDraft ? (
                <>
                  <button
                    type="button"
                    onClick={addTier}
                    className="min-h-11 px-3 py-2 rounded-lg text-[11px] font-semibold border border-border/70"
                  >
                    {t('master.billing.pricing.tier.add')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void saveDraftComposite()}
                    disabled={
                      saving ||
                      !draftForm ||
                      (mutationCapabilities != null && !mutationCapabilities.compositeSaveDraft) ||
                      tierIssues.some((issue) => issue.kind !== 'missing_price')
                    }
                    className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-[var(--brand)] text-white"
                  >
                    {t('master.billing.pricing.saveDraft.button')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPublishOpen(true)}
                    disabled={saving || draftTiers.length === 0}
                    className="min-h-11 px-3 py-2 rounded-lg text-[11px] font-semibold border border-[var(--brand)] text-[var(--brand)]"
                  >
                    {t('master.billing.pricing.tier.publish')}
                  </button>
                </>
              ) : null}
              {selectedVersion?.status === 'DRAFT' && (selectedVersion.usageCount ?? 0) === 0 ? (
                <button
                  type="button"
                  onClick={() => setArchiveConfirmOpen(true)}
                  disabled={saving}
                  className="min-h-11 px-3 py-2 rounded-lg text-[11px] font-semibold border border-border/70"
                >
                  {t('master.billing.pricing.archive.button')}
                </button>
              ) : null}
              {canDeleteDraft ? (
                <button
                  type="button"
                  onClick={() => setDeleteConfirmOpen(true)}
                  disabled={saving}
                  className="min-h-11 px-3 py-2 rounded-lg text-[11px] font-semibold border border-destructive/60 text-destructive"
                >
                  {t('master.billing.pricing.delete.button')}
                </button>
              ) : null}
              {canCancelScheduled ? (
                <button
                  type="button"
                  onClick={() => setCancelScheduleConfirmOpen(true)}
                  disabled={saving}
                  className="min-h-11 px-3 py-2 rounded-lg text-[11px] font-semibold border border-border/70"
                >
                  {t('master.billing.pricing.schedule.cancel.button')}
                </button>
              ) : null}
            </div>
          </>
        )}
      </div>
    </div>
  );

  const renderSimulationTab = () => (
    <div className="grid grid-cols-1 xl:grid-cols-[260px_minmax(0,1fr)] gap-4">
      {renderBookPicker()}
      <div className="surface-premium p-5 space-y-4">
        <div className="flex flex-wrap gap-2">
          {versions.map((version) => (
            <button
              key={version.id}
              type="button"
              onClick={() => selectVersion(version.id)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold ${
                selectedVersionId === version.id
                  ? 'bg-[var(--brand-soft)] text-[var(--brand)]'
                  : 'bg-muted/40 text-muted-foreground'
              }`}
            >
              {version.versionLabel ?? `v${version.versionNumber}`}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="text-xs space-y-1">
            <span className="text-muted-foreground">{t('master.billing.pricing.simulation.vehicleCount')}</span>
            <input
              type="number"
              min={0}
              value={vehicleCount}
              onChange={(event) => setVehicleCount(Number(event.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-border/70"
            />
          </label>
          <label className="text-xs space-y-1">
            <span className="text-muted-foreground">{t('master.billing.pricing.simulation.discountPercent')}</span>
            <input
              type="text"
              inputMode="decimal"
              value={discountPercent}
              onChange={(event) => setDiscountPercent(event.target.value)}
              placeholder="0"
              className="w-full px-3 py-2 rounded-xl border border-border/70"
            />
          </label>
          <div className="flex items-end">
            <button
              type="button"
              onClick={() => void runSimulation()}
              disabled={simulationLoading || !selectedVersionId}
              className="w-full px-3 py-2 rounded-xl text-xs font-semibold bg-[var(--brand)] text-white"
            >
              {t('master.billing.pricing.simulation.start')}
            </button>
          </div>
        </div>

        {simulation ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {(
                [
                  [t('master.billing.pricing.simulation.metric.base'), simulation.baseAmountCents],
                  [t('master.billing.pricing.simulation.metric.discount'), simulation.discountCents],
                  [t('master.billing.pricing.simulation.metric.net'), simulation.netCents],
                  [t('master.billing.pricing.simulation.metric.tax'), simulation.taxCents],
                  [t('master.billing.pricing.simulation.metric.gross'), simulation.grossCents],
                ] as const
              ).map(([label, cents]) => (
                <div key={label} className="rounded-xl border border-border/60 p-3">
                  <div className="text-[10px] uppercase text-muted-foreground">{label}</div>
                  <div className="text-sm font-semibold mt-1">
                    {typeof cents === 'number'
                      ? formatMoneyCents(cents, simulation.currency)
                      : '—'}
                  </div>
                </div>
              ))}
            </div>

            <div className="text-xs text-muted-foreground">
              {t('master.billing.pricing.simulation.resultSummary', {
                model: t(pricingModelKey(simulation.pricingModel)),
                status: simulation.calculationStatus,
                tierSuffix: simulation.matchedTier
                  ? t('master.billing.pricing.simulation.tierSuffix', {
                      range: formatTierRange(
                        simulation.matchedTier.minVehicles,
                        simulation.matchedTier.maxVehicles,
                      ),
                    })
                  : '',
              })}
            </div>

            <div className="overflow-x-auto rounded-xl border border-border/60">
              <table className="w-full min-w-[640px]">
                <thead>
                  <tr className="bg-muted/40">
                    {(
                      [
                        t('master.billing.pricing.simulation.table.tier'),
                        t('master.billing.pricing.simulation.table.quantity'),
                        t('master.billing.pricing.simulation.table.unitPrice'),
                        t('master.billing.pricing.simulation.table.total'),
                      ] as const
                    ).map((header) => (
                      <th
                        key={header}
                        className="text-left px-3 py-2 text-[10px] font-semibold uppercase text-muted-foreground"
                      >
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {simulation.tierLines.map((line) => (
                    <tr key={`${line.sortOrder}-${line.minVehicles}`} className="border-t border-border/50">
                      <td className="px-3 py-2 text-xs">
                        {formatTierRange(line.minVehicles, line.maxVehicles)}
                      </td>
                      <td className="px-3 py-2 text-xs tabular-nums">{line.quantity}</td>
                      <td className="px-3 py-2 text-xs">
                        {formatMoneyCents(line.unitPriceCents, simulation.currency)}
                      </td>
                      <td className="px-3 py-2 text-xs">
                        {formatMoneyCents(line.subtotalCents, simulation.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <EmptyState
            compact
            title={t('master.billing.pricing.simulation.empty.title')}
            description={t('master.billing.pricing.simulation.empty.description')}
          />
        )}
      </div>
    </div>
  );

  const renderStripePanel = (
    mode: 'TEST' | 'LIVE',
    status: AdminStripeCatalogMappingStatusDto | null,
  ) => {
    const versionMappable = isCatalogVersionMappable(selectedVersionDisplayStatus);
    const runtimeAligned = isStripeModeRuntimeAligned(mode, status?.runtimeStripeMode);
    const actionsDisabled = stripeLoading || !versionMappable || !runtimeAligned;
    const modeLabel =
      mode === 'TEST'
        ? t('master.billing.pricing.stripe.modeTest')
        : t('master.billing.pricing.stripe.modeLive');

    return (
      <div className="rounded-xl border border-border/60 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h4 className="text-sm font-semibold">{modeLabel}</h4>
          {status?.mapping ? (
            <StatusChip tone={stripeMappingStatusTone(status.mapping.mappingStatus)}>
              {stripeMappingStatusLabel(status.mapping.mappingStatus)}
            </StatusChip>
          ) : (
            <StatusChip tone="neutral">{stripeMappingStatusLabel(null)}</StatusChip>
          )}
        </div>
        {!versionMappable ? (
          <p className="text-[11px] sq-tone-warning px-2 py-1 rounded">
            {t('master.billing.pricing.stripe.draftBlocked')}
          </p>
        ) : null}
        {!runtimeAligned && versionMappable ? (
          <p className="text-[11px] sq-tone-warning px-2 py-1 rounded">
            {t('master.billing.pricing.stripe.crossModeBlocked', { panelMode: modeLabel })}
          </p>
        ) : null}
        {status?.mapping ? (
          <div className="text-xs space-y-1">
            <div>
              {t('master.billing.pricing.stripe.mappingProduct')}:{' '}
              <code>{status.mapping.stripeProductId}</code>
            </div>
            <div>
              {t('master.billing.pricing.stripe.mappingPrice')}: <code>{status.mapping.stripePriceId}</code>
            </div>
            {status.mapping.lastError ? (
              <div className="sq-tone-warning px-2 py-1 rounded">{status.mapping.lastError}</div>
            ) : null}
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                disabled={actionsDisabled}
                onClick={() => void validateStripeMapping(status.mapping!.id)}
                className="min-h-11 px-3 py-2 rounded-lg text-[11px] font-semibold border border-border/70"
              >
                {t('master.billing.pricing.stripe.validate')}
              </button>
              <button
                type="button"
                disabled={actionsDisabled}
                onClick={() => void createStripeCatalog(mode)}
                className="min-h-11 px-3 py-2 rounded-lg text-[11px] font-semibold border border-border/70"
              >
                {t('master.billing.pricing.stripe.createSync')}
              </button>
              {status.mapping.mappingStatus === 'FAILED' && runtimeAligned ? (
                <button
                  type="button"
                  disabled={stripeLoading}
                  onClick={() => void retryStripeMapping(status.mapping!.id)}
                  className="min-h-11 px-3 py-2 rounded-lg text-[11px] font-semibold border border-destructive/50 text-destructive"
                >
                  {t('master.billing.pricing.stripe.retrySync')}
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="text-xs text-muted-foreground space-y-2">
            <p>{t('master.billing.pricing.stripe.noMapping')}</p>
            <button
              type="button"
              disabled={actionsDisabled}
              onClick={() => void createStripeCatalog(mode)}
              className="min-h-11 px-3 py-2 rounded-lg text-[11px] font-semibold border border-border/70"
            >
              {t('master.billing.pricing.stripe.createSync')}
            </button>
          </div>
        )}
      </div>
    );
  };

  const renderStripeTab = () => (
    <div className="grid grid-cols-1 xl:grid-cols-[260px_minmax(0,1fr)] gap-4">
      {renderBookPicker()}
      <div className="surface-premium p-5 space-y-4">
        <div className="flex flex-wrap gap-2">
          {versions.map((version) => (
            <button
              key={version.id}
              type="button"
              onClick={() => selectVersion(version.id)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold ${
                selectedVersionId === version.id
                  ? 'bg-[var(--brand-soft)] text-[var(--brand)]'
                  : 'bg-muted/40 text-muted-foreground'
              }`}
            >
              {version.versionLabel ?? `v${version.versionNumber}`}
            </button>
          ))}
        </div>

        {stripeRuntimeMode ? (
          <p
            className="text-xs font-semibold rounded-lg px-3 py-2 bg-[var(--brand-soft)] text-[var(--brand)]"
            data-testid="master-pricing-stripe-runtime-banner"
          >
            {t('master.billing.pricing.stripe.runtimeBanner', { mode: stripeRuntimeMode })}
          </p>
        ) : null}

        {stripeMessage ? (
          <p className="text-xs rounded-lg px-3 py-2 bg-muted/30">{stripeMessage}</p>
        ) : null}

        <div className="rounded-xl border border-border/60 p-4 space-y-3">
          <h4 className="text-sm font-semibold">
            {t('master.billing.pricing.stripe.versionSyncTitle')}
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-xs">
              <thead>
                <tr className="bg-muted/40 text-left">
                  <th className="px-2 py-2">{t('master.billing.pricing.stripe.syncTable.version')}</th>
                  <th className="px-2 py-2">{t('master.billing.pricing.stripe.syncTable.test')}</th>
                  <th className="px-2 py-2">{t('master.billing.pricing.stripe.syncTable.live')}</th>
                </tr>
              </thead>
              <tbody>
                {versions
                  .filter(
                    (version) =>
                      isCatalogVersionMappable(resolvePriceVersionDisplayStatus(version)),
                  )
                  .map((version) => {
                    const testMapping = bookCatalogMappings.find(
                      (row) => row.priceVersionId === version.id && row.stripeMode === 'TEST',
                    );
                    const liveMapping = bookCatalogMappings.find(
                      (row) => row.priceVersionId === version.id && row.stripeMode === 'LIVE',
                    );
                    return (
                      <tr key={version.id} className="border-t border-border/50">
                        <td className="px-2 py-2 font-medium">
                          {version.versionLabel ?? `v${version.versionNumber}`}
                        </td>
                        <td className="px-2 py-2">
                          <StatusChip tone={stripeMappingStatusTone(testMapping?.mappingStatus)}>
                            {stripeMappingStatusLabel(testMapping?.mappingStatus)}
                          </StatusChip>
                        </td>
                        <td className="px-2 py-2">
                          <StatusChip tone={stripeMappingStatusTone(liveMapping?.mappingStatus)}>
                            {stripeMappingStatusLabel(liveMapping?.mappingStatus)}
                          </StatusChip>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {renderStripePanel('TEST', stripeTestStatus)}
          {renderStripePanel('LIVE', stripeLiveStatus)}
        </div>

        <details className="rounded-xl border border-border/60 p-4 group">
          <summary className="text-sm font-semibold cursor-pointer list-none">
            {t('master.billing.pricing.stripe.advancedTitle')}
          </summary>
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={stripeMode}
              onChange={(event) => setStripeMode(event.target.value as 'TEST' | 'LIVE')}
              className="min-h-11 px-3 py-2 rounded-xl border border-border/70 text-xs"
            >
              <option value="TEST">{t('master.billing.pricing.stripe.modeTest')}</option>
              <option value="LIVE">{t('master.billing.pricing.stripe.modeLive')}</option>
            </select>
            <input
              value={stripeProductId}
              onChange={(event) => setStripeProductId(event.target.value)}
              placeholder={t('master.billing.pricing.stripe.placeholder.productId')}
              className="min-h-11 px-3 py-2 rounded-xl border border-border/70 text-xs"
            />
            <input
              value={stripePriceId}
              onChange={(event) => setStripePriceId(event.target.value)}
              placeholder={t('master.billing.pricing.stripe.placeholder.priceId')}
              className="min-h-11 px-3 py-2 rounded-xl border border-border/70 text-xs"
            />
          </div>
          <button
            type="button"
            disabled={
              stripeLoading ||
              !selectedVersionId ||
              !isCatalogVersionMappable(selectedVersionDisplayStatus) ||
              !isStripeModeRuntimeAligned(stripeMode, stripeRuntimeMode)
            }
            onClick={() => void connectStripeMapping()}
            className="mt-3 min-h-11 px-3 py-2 rounded-xl text-xs font-semibold bg-[var(--brand)] text-white"
          >
            {t('master.billing.pricing.stripe.advancedConnect')}
          </button>
        </details>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="space-y-4">
        <SkeletonCard className="h-10" />
        <div className="grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)] gap-4">
          <SkeletonCard className="h-64" />
          <SkeletonCard className="h-96" />
        </div>
      </div>
    );
  }

  if (error && !pricebooks.length && !catalogProducts.length) {
    return (
      <ErrorState
        title={t('master.billing.pricing.loadError.title')}
        description={error}
        onRetry={() => void reloadAll()}
      />
    );
  }

  return (
    <div className="space-y-4" data-testid="master-pricing-tab">
      <MasterPricingSubTabBar
        activeTab={pricingTab}
        onTabChange={handlePricingSubTabChange}
      />

      {error ? (
        <p className="text-xs sq-tone-warning rounded-lg px-3 py-2">{error}</p>
      ) : null}

      {pricingTab === 'products' ? renderProductsTab() : null}
      {pricingTab === 'versions' ? renderVersionsTab() : null}
      {pricingTab === 'tiers' ? renderTiersTab() : null}
      {pricingTab === 'simulation' ? renderSimulationTab() : null}
      {pricingTab === 'stripe' ? renderStripeTab() : null}

      <BillingPublishModal
        open={publishOpen}
        onOpenChange={setPublishOpen}
        draftEffectiveFrom={draftForm?.effectiveFrom ?? selectedVersion?.effectiveFrom}
        hasMissingPrices={draftTiers.some((tier) => tier.unitPriceCents == null)}
        onConfirm={handlePublish}
        loading={saving}
      />

      <ConfirmDialog
        open={dirtyNavOpen}
        onOpenChange={(open) => {
          if (!open) dirtyNavActionRef.current = null;
          setDirtyNavOpen(open);
        }}
        title={t('master.billing.pricing.dirty.title')}
        description={t('master.billing.pricing.dirty.description')}
        confirmLabel={t('master.billing.pricing.dirty.discard')}
        cancelLabel={t('master.billing.pricing.dirty.stay')}
        tone="critical"
        onConfirm={() => {
          const action = dirtyNavActionRef.current;
          dirtyNavActionRef.current = null;
          setDirtyNavOpen(false);
          if (draftForm) {
            setDraftForm(clonePricebookDraftForm(draftBaseline ?? draftForm));
            setDraftTiers((draftBaseline ?? draftForm).tiers);
          }
          action?.();
        }}
      />

      <ConfirmDialog
        open={archiveConfirmOpen}
        onOpenChange={setArchiveConfirmOpen}
        title={t('master.billing.pricing.archive.title')}
        description={t('master.billing.pricing.archive.description', {
          label: selectedVersionLabel,
        })}
        confirmLabel={t('master.billing.pricing.archive.confirm')}
        loading={saving}
        onConfirm={() => void handleArchive()}
      />

      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title={t('master.billing.pricing.delete.title')}
        description={t('master.billing.pricing.delete.description', {
          label: selectedVersionLabel,
        })}
        confirmLabel={t('master.billing.pricing.delete.confirm')}
        tone="critical"
        loading={saving}
        onConfirm={() => void handleDeleteDraft()}
      />

      <ConfirmDialog
        open={cancelScheduleConfirmOpen}
        onOpenChange={setCancelScheduleConfirmOpen}
        title={t('master.billing.pricing.schedule.cancel.title')}
        description={t('master.billing.pricing.schedule.cancel.description', {
          label: selectedVersionLabel,
        })}
        confirmLabel={t('master.billing.pricing.schedule.cancel.confirm')}
        tone="critical"
        loading={saving}
        onConfirm={() => void handleCancelScheduled()}
      />

      {createOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="surface-premium p-5 w-full max-w-md space-y-4">
            <h3 className="text-[15px] font-semibold">{t('master.billing.pricing.create.title')}</h3>
            <input
              value={newBookName}
              onChange={(event) => setNewBookName(event.target.value)}
              placeholder={t('master.billing.pricing.create.namePlaceholder')}
              className="w-full px-3 py-2 rounded-xl border border-border/70 text-xs"
            />
            <select
              value={newBookProductKey}
              onChange={(event) => setNewBookProductKey(event.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-border/70 text-xs"
            >
              {creatableProducts.map((product) => (
                <option key={product.id} value={product.key}>
                  {product.name}
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-3 py-1.5 rounded-lg text-xs border border-border/70"
              >
                {t('master.billing.pricing.create.cancel')}
              </button>
              <button
                type="button"
                onClick={() => void handleCreatePricebook()}
                disabled={saving || creatableProducts.length === 0}
                className="px-3 py-1.5 rounded-lg text-xs bg-[var(--brand)] text-white font-semibold"
              >
                {t('master.billing.pricing.create.confirm')}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
