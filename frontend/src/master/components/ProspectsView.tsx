import { Building2, Search, Plus, Upload, Sparkles, Table2, Map, ArrowUpDown } from 'lucide-react';
import { useState, useMemo, useCallback, useEffect } from 'react';
import {
  MetricCard,
  EmptyState,
  StatusChip,
  StatusDot,
  PriorityBadge,
  FormDialog,
  prospectStatusTone,
  prospectPriorityTone,
} from '../../components/patterns';
import { MasterPageHeader } from '../shell';
import { MasterErrorState, MasterLoadingState } from '../shell/MasterPageStates';
import { toast } from 'sonner';
import { useLanguage } from '../../i18n/LanguageContext';
import { api } from '../../lib/api';
import type { ProspectDetailDto, ProspectListItemDto } from '../../lib/prospects.types';
import { ProspectDetailView, type ProspectDetailLoadPhase } from './ProspectDetailView';
import { ProspectQuickViewDrawer } from './ProspectQuickViewDrawer';
import { ProspectCsvImportDialog } from './ProspectCsvImportDialog';
import {
  isValidProspectId,
  readProspectDetailModeDrawer,
  readRawProspectIdFromSearch,
  syncProspectIdInUrl,
} from './prospects-url';
import {
  formatProspectBusinessType,
  formatProspectPriority,
  formatProspectStatus,
  isClientOnlyProspectStatusFilter,
  parseProspectBusinessTypeFilter,
  parseProspectPriorityFilter,
  parseProspectStatusFilter,
} from '../../lib/prospects.types';
import {
  translateProspectUiBusinessTypeLabel,
  translateProspectUiPriorityLabel,
  translateProspectUiStatusLabel,
} from '../../lib/prospects-i18n';
import { isValidCoord } from '../../lib/geospatial';
import {
  ProspectsGeographicMap,
  type ProspectMapPin,
} from './ProspectsGeographicMap';

const LIST_PAGE_SIZE = 20;
const MAP_LIST_LIMIT = 100;

const ADD_BUSINESS_TYPE_VALUES = [
  'Taxi Company',
  'Rental Company',
  'Fleet Operator',
  'Logistics Company',
  'Courier Service',
  'Shuttle Service',
  'Medical Transport',
  'Driving School',
  'Car Sharing',
  'Workshop Partner',
] as const;

/* ── Design-system token helpers ── */
const CARD = 'surface-premium overflow-hidden';
const INPUT =
  'w-full px-4 py-2.5 rounded-xl border border-border bg-muted/50 text-sm text-foreground transition-colors outline-none focus:border-[color:var(--brand)] placeholder:text-muted-foreground';
const LABEL = 'block text-xs font-semibold uppercase tracking-wider mb-1.5 text-muted-foreground';
const HEAD = 'text-xs font-semibold uppercase tracking-wider text-muted-foreground';
const TAB_BAR = 'sq-tab-bar flex gap-1 p-1 rounded-md overflow-x-auto w-fit';

type ProspectStatus =
  | 'New'
  | 'Enriched'
  | 'Ready to Contact'
  | 'Contacted'
  | 'Replied'
  | 'Qualified'
  | 'Not Interested'
  | 'Negotiation'
  | 'Lost'
  | 'Converted';
type ProspectPriority = 'Low' | 'Medium' | 'High';
type ProspectSource = 'Manual' | 'CSV Import' | 'Web Scraping' | 'Referral' | 'LinkedIn' | 'Event';

const FILTER_STATUS_VALUES: ProspectStatus[] = [
  'New',
  'Enriched',
  'Ready to Contact',
  'Contacted',
  'Replied',
  'Qualified',
  'Not Interested',
  'Negotiation',
  'Lost',
  'Converted',
];

const FILTER_PRIORITY_VALUES: ProspectPriority[] = ['Low', 'Medium', 'High'];

interface ProspectNote {
  id: string;
  text: string;
  author: string;
  date: string;
}

interface ProspectActivity {
  id: string;
  action: string;
  date: string;
  by: string;
}

interface Prospect {
  id: string;
  companyName: string;
  businessType: string;
  city: string;
  country: string;
  website: string;
  phone: string;
  email: string;
  fleetSizeEstimate: number;
  source: ProspectSource;
  status: ProspectStatus;
  priority: ProspectPriority;
  assignedTo: string;
  lastContact: string;
  nextAction: string;
  tags: string[];
  notes: ProspectNote[];
  activity: ProspectActivity[];
  aiSummary: {
    category: string;
    productFit: string;
    useCase: string;
    outreachAngle: string;
  };
  latitude: number | null;
  longitude: number | null;
}

function readProspectsUrlState(): {
  rawProspectId: string | null;
  detailModeDrawer: boolean;
} {
  const search = typeof window !== 'undefined' ? window.location.search : '';
  return {
    rawProspectId: readRawProspectIdFromSearch(search),
    detailModeDrawer: readProspectDetailModeDrawer(search),
  };
}

function mapListItemToProspect(dto: ProspectListItemDto): Prospect {
  return {
    id: dto.id,
    companyName: dto.companyName,
    businessType: formatProspectBusinessType(dto.businessType),
    city: dto.city ?? '',
    country: dto.country ?? '',
    website: '',
    phone: dto.phone ?? '',
    email: dto.email ?? '',
    fleetSizeEstimate: 0,
    source: 'Manual',
    status: formatProspectStatus(dto.status) as ProspectStatus,
    priority: formatProspectPriority(dto.priority) as ProspectPriority,
    assignedTo: dto.assignedToUserId ?? '',
    lastContact: dto.lastContactedAt
      ? new Date(dto.lastContactedAt).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })
      : '',
    nextAction: '',
    tags: [],
    notes: [],
    activity: [],
    aiSummary: {
      category: formatProspectBusinessType(dto.businessType),
      productFit: '',
      useCase: '',
      outreachAngle: '',
    },
    latitude:
      dto.primaryLatitude != null && isValidCoord(dto.primaryLatitude, dto.primaryLongitude ?? null)
        ? dto.primaryLatitude
        : null,
    longitude:
      dto.primaryLongitude != null && isValidCoord(dto.primaryLatitude ?? null, dto.primaryLongitude)
        ? dto.primaryLongitude
        : null,
  };
}

// === COMPONENT ===
export function ProspectsView() {
  const { t, formattingLocale } = useLanguage();
  const initialUrl = readProspectsUrlState();
  const [urlProspectRaw, setUrlProspectRaw] = useState<string | null>(initialUrl.rawProspectId);
  const [detailModeDrawer, setDetailModeDrawer] = useState(initialUrl.detailModeDrawer);
  const [detailPhase, setDetailPhase] = useState<ProspectDetailLoadPhase>('loading');
  const [detailDto, setDetailDto] = useState<ProspectDetailDto | null>(null);
  const [detailError, setDetailError] = useState<string | undefined>();
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [mapProspects, setMapProspects] = useState<Prospect[]>([]);
  const [mapLoading, setMapLoading] = useState(false);
  const [mapLoadError, setMapLoadError] = useState(false);
  const [listLoading, setListLoading] = useState(true);
  const [listLoadError, setListLoadError] = useState(false);
  const [listTotal, setListTotal] = useState(0);
  const [listPage, setListPage] = useState(1);
  const [listTotalPages, setListTotalPages] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [filterCity, setFilterCity] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterPriority, setFilterPriority] = useState('all');
  const [filterSource, setFilterSource] = useState('all');
  const [viewMode, setViewMode] = useState<'table' | 'map'>('table');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [sortField, setSortField] = useState<string>('companyName');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  // Add modal state
  const [addForm, setAddForm] = useState({ companyName: '', businessType: 'Taxi Company', city: '', country: 'Germany', website: '', phone: '', email: '', fleetSizeEstimate: '', priority: 'Medium' as ProspectPriority, source: 'Manual' as ProspectSource });

  const loadProspects = useCallback(async () => {
    setListLoading(true);
    setListLoadError(false);
    try {
      const statusParam = isClientOnlyProspectStatusFilter(filterStatus)
        ? undefined
        : parseProspectStatusFilter(filterStatus);
      const res = await api.prospects.listPaginated({
        page: listPage,
        limit: LIST_PAGE_SIZE,
        search: searchQuery.trim() || undefined,
        status: statusParam,
        priority: parseProspectPriorityFilter(filterPriority),
        businessType: parseProspectBusinessTypeFilter(filterType),
      });
      setProspects(res.data.map(mapListItemToProspect));
      setListTotal(res.meta.total);
      setListTotalPages(res.meta.totalPages ?? Math.max(1, Math.ceil(res.meta.total / res.meta.limit)));
    } catch {
      setListLoadError(true);
      toast.error(t('master.prospects.load.listError'));
    } finally {
      setListLoading(false);
    }
  }, [filterPriority, filterStatus, filterType, listPage, searchQuery, t]);

  const loadMapProspects = useCallback(async () => {
    setMapLoading(true);
    setMapLoadError(false);
    try {
      const statusParam = isClientOnlyProspectStatusFilter(filterStatus)
        ? undefined
        : parseProspectStatusFilter(filterStatus);
      const res = await api.prospects.listPaginated({
        page: 1,
        limit: MAP_LIST_LIMIT,
        search: searchQuery.trim() || undefined,
        status: statusParam,
        priority: parseProspectPriorityFilter(filterPriority),
        businessType: parseProspectBusinessTypeFilter(filterType),
      });
      setMapProspects(res.data.map(mapListItemToProspect));
    } catch {
      setMapLoadError(true);
      toast.error(t('master.prospects.load.listError'));
    } finally {
      setMapLoading(false);
    }
  }, [filterPriority, filterStatus, filterType, searchQuery, t]);

  useEffect(() => {
    void loadProspects();
  }, [loadProspects]);

  useEffect(() => {
    if (viewMode === 'map') void loadMapProspects();
  }, [viewMode, loadMapProspects]);

  const urlProspectValid =
    urlProspectRaw && isValidProspectId(urlProspectRaw) ? urlProspectRaw : null;
  const urlProspectInvalid = Boolean(urlProspectRaw && !isValidProspectId(urlProspectRaw));

  const refreshUrlFromLocation = useCallback(() => {
    const state = readProspectsUrlState();
    setUrlProspectRaw(state.rawProspectId);
    setDetailModeDrawer(state.detailModeDrawer);
  }, []);

  useEffect(() => {
    const onPop = () => refreshUrlFromLocation();
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [refreshUrlFromLocation]);

  const loadProspectDetail = useCallback(async (id: string) => {
    setDetailPhase('loading');
    setDetailDto(null);
    setDetailError(undefined);
    const result = await api.prospects.getDetailResult(id);
    if (result.ok && result.data) {
      setDetailDto(result.data);
      setDetailPhase('ready');
      return;
    }
    if (result.status === 404) {
      setDetailPhase('not-found');
      return;
    }
    if (result.status === 403) {
      setDetailPhase('unauthorized');
      setDetailError(result.errorMessage);
      return;
    }
    setDetailPhase('error');
    setDetailError(result.errorMessage);
  }, []);

  useEffect(() => {
    if (urlProspectInvalid) {
      setDetailPhase('error');
      setDetailDto(null);
      setDetailError(t('master.prospects.detail.invalidIdDescription'));
      return;
    }
    if (!urlProspectValid) {
      setDetailDto(null);
      return;
    }
    void loadProspectDetail(urlProspectValid);
  }, [
    urlProspectValid,
    urlProspectInvalid,
    detailModeDrawer,
    loadProspectDetail,
    t,
  ]);

  const openProspect = useCallback(
    (id: string, opts?: { drawer?: boolean }) => {
      syncProspectIdInUrl(id, { detailModeDrawer: opts?.drawer, replace: false });
      refreshUrlFromLocation();
    },
    [refreshUrlFromLocation],
  );

  const closeProspect = useCallback(() => {
    syncProspectIdInUrl(null, { replace: false });
    refreshUrlFromLocation();
    setDetailDto(null);
  }, [refreshUrlFromLocation]);

  const openProspectFullPage = useCallback(() => {
    if (!urlProspectValid) return;
    syncProspectIdInUrl(urlProspectValid, { detailModeDrawer: false, replace: false });
    refreshUrlFromLocation();
  }, [refreshUrlFromLocation, urlProspectValid]);

  useEffect(() => {
    setListPage(1);
  }, [searchQuery, filterType, filterCity, filterStatus, filterPriority, filterSource]);

  const uniqueCities = [...new Set(prospects.map(p => p.city).filter(Boolean))].sort();
  const uniqueTypes = [...new Set(prospects.map(p => p.businessType))].sort();

  const filtered = useMemo(() => {
    let result = prospects.filter(p => {
      const q = searchQuery.toLowerCase();
      const matchesSearch = !q || p.companyName.toLowerCase().includes(q) || p.city.toLowerCase().includes(q) || p.email.toLowerCase().includes(q) || p.businessType.toLowerCase().includes(q);
      const matchesClientStatus =
        filterStatus === 'all' ||
        !isClientOnlyProspectStatusFilter(filterStatus) ||
        p.status === filterStatus;
      return matchesSearch
        && (filterType === 'all' || p.businessType === filterType)
        && (filterCity === 'all' || p.city === filterCity)
        && matchesClientStatus
        && (filterPriority === 'all' || p.priority === filterPriority)
        && (filterSource === 'all' || p.source === filterSource);
    });
    result.sort((a, b) => {
      const aVal = (a as any)[sortField] ?? '';
      const bVal = (b as any)[sortField] ?? '';
      const cmp = typeof aVal === 'number' ? aVal - bVal : String(aVal).localeCompare(String(bVal));
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return result;
  }, [prospects, searchQuery, filterType, filterCity, filterStatus, filterPriority, filterSource, sortField, sortDir]);

  const mapFilteredResolved = useMemo(() => {
    return mapProspects.filter(p => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        p.companyName.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.businessType.toLowerCase().includes(q);
      const matchesClientStatus =
        filterStatus === 'all' ||
        !isClientOnlyProspectStatusFilter(filterStatus) ||
        p.status === filterStatus;
      return (
        matchesSearch &&
        (filterType === 'all' || p.businessType === filterType) &&
        (filterCity === 'all' || p.city === filterCity) &&
        matchesClientStatus &&
        (filterPriority === 'all' || p.priority === filterPriority) &&
        (filterSource === 'all' || p.source === filterSource)
      );
    });
  }, [
    mapProspects,
    searchQuery,
    filterType,
    filterCity,
    filterStatus,
    filterPriority,
    filterSource,
  ]);

  const mapPins = useMemo((): ProspectMapPin[] => {
    return mapFilteredResolved
      .filter((p) => isValidCoord(p.latitude, p.longitude))
      .map((p) => ({
        id: p.id,
        companyName: p.companyName,
        latitude: p.latitude as number,
        longitude: p.longitude as number,
        priority: p.priority,
      }));
  }, [mapFilteredResolved]);

  const toggleSort = (field: string) => {
    if (sortField === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortField(field); setSortDir('asc'); }
  };

  const handleAddProspect = () => {
    const pendingAi = t('master.prospects.ai.pendingAnalysis');
    const np: Prospect = {
      id: `p-${Date.now()}`, companyName: addForm.companyName, businessType: addForm.businessType, city: addForm.city, country: addForm.country,
      website: addForm.website, phone: addForm.phone, email: addForm.email, fleetSizeEstimate: parseInt(addForm.fleetSizeEstimate, 10) || 0,
      source: addForm.source, status: 'New', priority: addForm.priority, assignedTo: '', lastContact: '', nextAction: t('master.prospects.add.nextActionAiEnrich'),
      tags: [], notes: [], activity: [{
        id: `a-${Date.now()}`,
        action: t('master.prospects.add.activityCreated'),
        date: new Date().toLocaleDateString(formattingLocale, { month: 'short', day: 'numeric', year: 'numeric' }),
        by: t('master.prospects.add.activityByYou'),
      }],
      aiSummary: { category: addForm.businessType, productFit: pendingAi, useCase: pendingAi, outreachAngle: pendingAi },
      latitude: null,
      longitude: null,
    };
    setProspects(prev => [np, ...prev]);
    setShowAddModal(false);
    setAddForm({ companyName: '', businessType: 'Taxi Company', city: '', country: 'Germany', website: '', phone: '', email: '', fleetSizeEstimate: '', priority: 'Medium', source: 'Manual' });
    toast.success(t('master.prospects.add.toastSuccess', { name: np.companyName }));
  };

  const inputClass = INPUT;
  const selectClass = `px-3 py-2.5 rounded-xl border text-sm font-medium appearance-none cursor-pointer border-border`;
  const thClass = `text-left px-3 py-3 text-xs font-semibold uppercase tracking-wider cursor-pointer select-none text-muted-foreground hover:text-foreground`;

  const dialogModals = (
    <>
      <FormDialog
        open={showAddModal}
        onOpenChange={setShowAddModal}
        title={t('master.prospects.add.title')}
        maxWidthClassName="sm:max-w-lg"
        footer={(
          <div className="flex w-full gap-3">
            <button type="button" onClick={() => setShowAddModal(false)} className="sq-press flex-1 rounded-xl border border-border px-4 py-2.5 font-semibold">{t('master.prospects.add.cancel')}</button>
            <button type="button" onClick={handleAddProspect} disabled={!addForm.companyName} className="sq-cta flex flex-1 items-center justify-center gap-2 px-4 py-2.5 font-semibold disabled:opacity-50"><Plus className="w-4 h-4" />{t('master.prospects.add.submit')}</button>
          </div>
        )}
      >
            <div className="space-y-4">
              <div><label className={`block text-sm font-semibold mb-1 text-foreground`}>{t('master.prospects.add.companyName')}</label><input value={addForm.companyName} onChange={e => setAddForm(f => ({ ...f, companyName: e.target.value }))} className={inputClass} /></div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className={`block text-sm font-semibold mb-1 text-foreground`}>{t('master.prospects.add.businessType')}</label><select value={addForm.businessType} onChange={e => setAddForm(f => ({ ...f, businessType: e.target.value }))} className={inputClass}>{ADD_BUSINESS_TYPE_VALUES.map(value => (<option key={value} value={value}>{translateProspectUiBusinessTypeLabel(value, t)}</option>))}</select></div>
                <div><label className={`block text-sm font-semibold mb-1 text-foreground`}>{t('master.prospects.add.priority')}</label><select value={addForm.priority} onChange={e => setAddForm(f => ({ ...f, priority: e.target.value as ProspectPriority }))} className={inputClass}>{FILTER_PRIORITY_VALUES.map(value => (<option key={value} value={value}>{translateProspectUiPriorityLabel(value, t)}</option>))}</select></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className={`block text-sm font-semibold mb-1 text-foreground`}>{t('master.prospects.add.city')}</label><input value={addForm.city} onChange={e => setAddForm(f => ({ ...f, city: e.target.value }))} className={inputClass} /></div>
                <div><label className={`block text-sm font-semibold mb-1 text-foreground`}>{t('master.prospects.add.country')}</label><input value={addForm.country} onChange={e => setAddForm(f => ({ ...f, country: e.target.value }))} className={inputClass} /></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className={`block text-sm font-semibold mb-1 text-foreground`}>{t('master.prospects.add.email')}</label><input value={addForm.email} onChange={e => setAddForm(f => ({ ...f, email: e.target.value }))} className={inputClass} type="email" /></div>
                <div><label className={`block text-sm font-semibold mb-1 text-foreground`}>{t('master.prospects.add.phone')}</label><input value={addForm.phone} onChange={e => setAddForm(f => ({ ...f, phone: e.target.value }))} className={inputClass} /></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className={`block text-sm font-semibold mb-1 text-foreground`}>{t('master.prospects.add.website')}</label><input value={addForm.website} onChange={e => setAddForm(f => ({ ...f, website: e.target.value }))} className={inputClass} /></div>
                <div><label className={`block text-sm font-semibold mb-1 text-foreground`}>{t('master.prospects.add.fleetSizeEstimate')}</label><input value={addForm.fleetSizeEstimate} onChange={e => setAddForm(f => ({ ...f, fleetSizeEstimate: e.target.value }))} className={inputClass} type="number" /></div>
              </div>
            </div>
      </FormDialog>
      <ProspectCsvImportDialog open={showImportDialog} onOpenChange={setShowImportDialog} />
    </>
  );

  if (urlProspectInvalid) {
    return (
      <>
        <MasterErrorState
          title={t('master.prospects.detail.invalidIdTitle')}
          error={t('master.prospects.detail.invalidIdDescription')}
          onRetry={closeProspect}
        />
        {dialogModals}
      </>
    );
  }

  if (urlProspectValid && !detailModeDrawer) {
    return (
      <>
        <ProspectDetailView
          phase={detailPhase}
          detail={detailDto}
          errorMessage={detailError}
          onBack={closeProspect}
          onRetry={() => void loadProspectDetail(urlProspectValid)}
          onDetailRefresh={() => void loadProspectDetail(urlProspectValid)}
        />
        {dialogModals}
      </>
    );
  }

  return (
    <>
      <MasterPageHeader
        title={t('master.prospects.list.title')}
        icon={<Building2 className="w-4 h-4" />}
        actions={
          <div className="flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => setShowImportDialog(true)}
              className="flex items-center gap-2 px-5 py-2.5 rounded-dialog sq-dialog-panel text-sm font-bold border border-border"
            >
              <Upload className="w-5 h-5" />
              {t('master.prospects.actions.importCsv')}
            </button>
            <button
              type="button"
              disabled
              title={t('master.prospects.actions.aiEnrichDisabledTitle')}
              aria-label={`${t('master.prospects.actions.aiEnrich')}. ${t('master.prospects.actions.aiEnrichDisabledTitle')}`}
              className="flex items-center gap-2 px-5 py-2.5 sq-cta text-sm font-bold opacity-50 cursor-not-allowed"
            >
              <Sparkles className="w-5 h-5" />
              {t('master.prospects.actions.aiEnrich')}
            </button>
            <button onClick={() => setShowAddModal(true)} className="flex items-center gap-2 px-5 py-2.5 sq-cta text-sm font-bold"><Plus className="w-5 h-5" />{t('master.prospects.list.newProspect')}</button>
          </div>
        }
      />

      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {([
          { labelKey: 'master.prospects.kpi.total' as const, count: listTotal, status: undefined },
          { labelKey: 'master.prospects.kpi.highPriority' as const, count: prospects.filter(p => p.priority === 'High').length, status: 'critical' as const },
          { labelKey: 'master.prospects.kpi.qualified' as const, count: prospects.filter(p => p.status === 'Qualified').length, status: 'success' as const },
          { labelKey: 'master.prospects.kpi.unassigned' as const, count: prospects.filter(p => !p.assignedTo).length, status: 'watch' as const },
          { labelKey: 'master.prospects.kpi.converted' as const, count: prospects.filter(p => p.status === 'Converted').length, status: 'success' as const },
        ]).map(k => (
          <MetricCard key={k.labelKey} label={t(k.labelKey)} value={k.count} status={k.status} />
        ))}
      </div>

      {/* FILTERS & VIEW TOGGLE */}
      <div className={`${CARD} p-4`}>
        <div className="flex flex-col lg:flex-row gap-4 justify-between">
          <div className="flex flex-wrap gap-3 flex-1">
            <div className={`flex items-center gap-2 flex-1 min-w-[200px] px-4 py-3 rounded-md border border-border`}>
              <Search className={`w-5 h-5 shrink-0 text-muted-foreground`} />
              <input type="text" placeholder={t('master.prospects.filter.searchPlaceholder')} value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className={`flex-1 bg-transparent outline-none text-sm font-medium bg-muted/50`} />
            </div>
            <select value={filterType} onChange={e => setFilterType(e.target.value)} className={`px-4 py-3 rounded-md border text-sm font-bold appearance-none cursor-pointer border-border`}><option value="all">{t('master.prospects.filter.allTypes')}</option>{uniqueTypes.map(typeLabel => (<option key={typeLabel} value={typeLabel}>{translateProspectUiBusinessTypeLabel(typeLabel, t)}</option>))}</select>
            <select value={filterCity} onChange={e => setFilterCity(e.target.value)} className={`px-4 py-3 rounded-md border text-sm font-bold appearance-none cursor-pointer border-border`}><option value="all">{t('master.prospects.filter.allCities')}</option>{uniqueCities.map(c => <option key={c} value={c}>{c}</option>)}</select>
            <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className={`px-4 py-3 rounded-md border text-sm font-bold appearance-none cursor-pointer border-border`}><option value="all">{t('master.prospects.filter.allStatus')}</option>{FILTER_STATUS_VALUES.map(s => (<option key={s} value={s}>{translateProspectUiStatusLabel(s, t)}</option>))}</select>
            <select value={filterPriority} onChange={e => setFilterPriority(e.target.value)} className={`px-4 py-3 rounded-md border text-sm font-bold appearance-none cursor-pointer border-border`}><option value="all">{t('master.prospects.filter.allPriority')}</option>{FILTER_PRIORITY_VALUES.map(p => (<option key={p} value={p}>{translateProspectUiPriorityLabel(p, t)}</option>))}</select>
          </div>
          <div className={`flex gap-1 p-1.5 rounded-lg shrink-0 bg-muted`}>
            <button onClick={() => setViewMode('table')} className={`px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 transition-all ${viewMode === 'table' ? ('bg-CARD text-foreground shadow-sm ring-1 ring-border') : ('text-muted-foreground hover:text-foreground')}`}><Table2 className="w-4 h-4" />{t('master.prospects.view.table')}</button>
            <button onClick={() => setViewMode('map')} className={`px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 transition-all ${viewMode === 'map' ? ('bg-CARD text-foreground shadow-sm ring-1 ring-border') : ('text-muted-foreground hover:text-foreground')}`}><Map className="w-4 h-4" />{t('master.prospects.view.map')}</button>
          </div>
        </div>
      </div>

      {/* TABLE VIEW */}
      {viewMode === 'table' && (
        <div className={`${CARD} overflow-hidden`}>
          {listLoading && <MasterLoadingState variant="table" className="m-4" />}
          {!listLoading && listLoadError && (
            <MasterErrorState
              title={t('master.prospects.load.listError')}
              onRetry={() => void loadProspects()}
            />
          )}
          {!listLoading && !listLoadError && filtered.length === 0 && (
            <EmptyState
              title={t('master.prospects.load.emptyTitle')}
              description={t('master.prospects.load.emptyDescription')}
            />
          )}
          {!listLoading && !listLoadError && filtered.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead><tr className={`border-b border-border`}>
                  <th onClick={() => toggleSort('companyName')} className={`${thClass} pl-6`}><span className="flex items-center gap-1">{t('master.prospects.table.company')} <ArrowUpDown className="w-3 h-3" /></span></th>
                  <th className={thClass}>{t('master.prospects.table.type')}</th>
                  <th onClick={() => toggleSort('city')} className={thClass}><span className="flex items-center gap-1">{t('master.prospects.table.city')} <ArrowUpDown className="w-3 h-3" /></span></th>
                  <th onClick={() => toggleSort('fleetSizeEstimate')} className={thClass}><span className="flex items-center gap-1">{t('master.prospects.table.fleetEst')} <ArrowUpDown className="w-3 h-3" /></span></th>
                  <th className={thClass}>{t('master.prospects.table.status')}</th>
                  <th className={thClass}>{t('master.prospects.table.priority')}</th>
                  <th className={thClass}>{t('master.prospects.table.assigned')}</th>
                  <th className={thClass}>{t('master.prospects.table.nextAction')}</th>
                </tr></thead>
                <tbody>
                  {filtered.map(p => (
                    <tr key={p.id} onClick={() => openProspect(p.id, { drawer: true })} className={`border-b last:border-b-0 transition-colors cursor-pointer border-border hover:bg-muted/50 ${urlProspectValid === p.id ? ('sq-tone-info') : ''}`}>
                      <td className="pl-6 pr-4 py-3.5"><p className={`text-sm font-semibold text-foreground`}>{p.companyName}</p><p className={`text-xs text-muted-foreground`}>{p.email}</p></td>
                      <td className={`px-4 py-3.5 text-sm text-muted-foreground`}>{translateProspectUiBusinessTypeLabel(p.businessType, t)}</td>
                      <td className={`px-4 py-3.5 text-sm text-muted-foreground`}>{p.city}</td>
                      <td className={`px-4 py-3.5 text-sm font-medium text-foreground`}>{p.fleetSizeEstimate || t('master.prospects.common.emptyValue')}</td>
                      <td className="px-4 py-3.5">
                        <StatusChip tone={prospectStatusTone(p.status)} className="!text-[11px]">
                          {translateProspectUiStatusLabel(p.status, t)}
                        </StatusChip>
                      </td>
                      <td className="px-4 py-3.5">
                        <PriorityBadge priority={p.priority} label={translateProspectUiPriorityLabel(p.priority, t)} className="!text-[11px]" />
                      </td>
                      <td className={`px-4 py-3.5 text-sm text-muted-foreground`}>
                        {p.assignedTo || (
                          <StatusChip tone="watch" className="!text-[10px]">
                            {t('master.prospects.table.unassigned')}
                          </StatusChip>
                        )}
                      </td>
                      <td className={`px-4 py-3.5 text-sm text-muted-foreground`}>{p.nextAction || t('master.prospects.common.emptyValue')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {!listLoading && !listLoadError && listTotalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
              <p className="text-xs text-muted-foreground">
                {t('master.prospects.pagination.range', {
                  start: (listPage - 1) * LIST_PAGE_SIZE + 1,
                  end: Math.min(listPage * LIST_PAGE_SIZE, listTotal),
                  total: listTotal,
                })}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={listPage <= 1}
                  onClick={() => setListPage(p => Math.max(1, p - 1))}
                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
                >
                  {t('master.prospects.pagination.back')}
                </button>
                <span className="text-xs text-muted-foreground">
                  {t('master.prospects.pagination.pageOf', { page: listPage, total: listTotalPages })}
                </span>
                <button
                  type="button"
                  disabled={listPage >= listTotalPages}
                  onClick={() => setListPage(p => Math.min(listTotalPages, p + 1))}
                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
                >
                  {t('master.prospects.pagination.forward')}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MAP VIEW */}
      {viewMode === 'map' && (
        <div className={`${CARD} p-4 space-y-3`}>
          {mapLoading && <MasterLoadingState variant="card" className="h-24" />}
          {!mapLoading && mapLoadError && (
            <MasterErrorState
              title={t('master.prospects.load.listError')}
              onRetry={() => void loadMapProspects()}
            />
          )}
          {!mapLoading && !mapLoadError && mapFilteredResolved.length > 0 && mapPins.length === 0 && (
            <EmptyState
              title={t('master.prospects.map.unlocatedTitle')}
              description={t('master.prospects.map.unlocatedDescription')}
            />
          )}
          {!mapLoading && !mapLoadError && mapFilteredResolved.length === 0 && (
            <EmptyState
              title={t('master.prospects.load.emptyTitle')}
              description={t('master.prospects.load.emptyDescription')}
            />
          )}
          {!mapLoading && !mapLoadError && mapPins.length > 0 && (
            <p className="text-xs text-muted-foreground">
              {t('master.prospects.map.locatedSummary', {
                located: mapPins.length,
                total: mapFilteredResolved.length,
              })}
            </p>
          )}
          {!mapLoading && !mapLoadError && mapPins.length > 0 && (
            <div className={`relative w-full h-[500px] rounded-lg overflow-hidden bg-muted`}>
              <ProspectsGeographicMap
                pins={mapPins}
                selectedId={urlProspectValid}
                onSelectPin={(id) => openProspect(id, { drawer: true })}
              />
              <div className={`absolute bottom-4 left-4 px-3 py-2 rounded-xl backdrop-blur-sm bg-muted/50 pointer-events-none`}>
                <div className="flex items-center gap-3 text-[10px] font-semibold">
                  <span className="flex items-center gap-1">
                    <StatusDot tone="critical" />
                    {t('master.prospects.map.legendHigh')}
                  </span>
                  <span className="flex items-center gap-1">
                    <StatusDot tone="watch" />
                    {t('master.prospects.map.legendMedium')}
                  </span>
                  <span className="flex items-center gap-1">
                    <StatusDot tone="info" />
                    {t('master.prospects.map.legendLow')}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <ProspectQuickViewDrawer
        open={detailModeDrawer && !!urlProspectValid}
        phase={detailPhase}
        detail={detailDto}
        errorMessage={detailError}
        onClose={closeProspect}
        onRetry={() => urlProspectValid && void loadProspectDetail(urlProspectValid)}
        onOpenFullPage={openProspectFullPage}
      />

      {dialogModals}
    </>
  );
}
