import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import {
  fetchOperationalDashboard,
  getOperationalDashboardSnapshot,
  subscribeOperationalDashboard,
  type OperationalFetchIntent,
} from './operational-cache';
import { loadFrontendMasterDashboardP2b3Budget } from './p2b3-frontend-budget';
import { OPERATIONAL_FETCH_UNAVAILABLE_I18N_KEY } from './operational-cache';
import { useLanguage, type TranslationKey } from '../../i18n/LanguageContext';
import {
  isMasterDashboardOperationalFetchErrorI18nKey,
  type MasterDashboardOperationalFetchErrorI18nKey,
} from '../../../../shared/master-dashboard/consumer-safe-error-contract';
import { mapDashboardOverallToNavState } from './operational-status-contract';
import type { OperationalClientProjection } from './operational-projection';
import type { MasterDashboardOperationalDto } from './types';

export interface UseMasterDashboardOperationalResult {
  data: MasterDashboardOperationalDto | null;
  projection: OperationalClientProjection | null;
  effectiveOverallStatus: MasterDashboardOperationalDto['overallStatus'];
  loading: boolean;
  error: string | null;
  isStale: boolean;
  isManualRefreshing: boolean;
  isBackgroundRefreshing: boolean;
  refresh: () => Promise<void>;
}

function presentOverall(
  data: MasterDashboardOperationalDto | null,
  projection: OperationalClientProjection | null,
): MasterDashboardOperationalDto['overallStatus'] {
  return projection?.effectiveOverallStatus ?? data?.overallStatus ?? 'unknown';
}

function resolveOperationalFetchErrorMessage(
  fetchError: string | null,
  translate: (key: TranslationKey, vars?: Record<string, string | number>) => string,
): string | null {
  if (!fetchError) return null;
  if (isMasterDashboardOperationalFetchErrorI18nKey(fetchError)) {
    return translate(fetchError as TranslationKey);
  }
  return translate(OPERATIONAL_FETCH_UNAVAILABLE_I18N_KEY);
}

export function useMasterDashboardOperational(): UseMasterDashboardOperationalResult {
  const { t } = useLanguage();
  const storeSnapshot = useSyncExternalStore(
    subscribeOperationalDashboard,
    getOperationalDashboardSnapshot,
    getOperationalDashboardSnapshot,
  );

  const [initialLoadPending, setInitialLoadPending] = useState(!storeSnapshot.data);
  const [error, setError] = useState<string | null>(null);

  const projection = storeSnapshot.projection;
  const effectiveOverallStatus = presentOverall(storeSnapshot.data, projection);
  const isStale = Boolean(projection?.currentStatusExpired);
  const isManualRefreshing = storeSnapshot.refreshUi.manualInFlight;
  const isBackgroundRefreshing = storeSnapshot.refreshUi.backgroundInFlight;

  const load = useCallback(
    async (force = false, intent?: OperationalFetchIntent) => {
      const resolvedIntent: OperationalFetchIntent =
        intent ?? (force ? 'manual' : 'initial');
      const isInitial = resolvedIntent === 'initial';
      if (isInitial && !storeSnapshot.data) {
        setInitialLoadPending(true);
        setError(null);
      }
      try {
        await fetchOperationalDashboard(force, resolvedIntent);
        if (isInitial) {
          setError(null);
        }
      } catch {
        if (!storeSnapshot.data) {
          setError(
            t(OPERATIONAL_FETCH_UNAVAILABLE_I18N_KEY as MasterDashboardOperationalFetchErrorI18nKey),
          );
        }
      } finally {
        if (isInitial) {
          setInitialLoadPending(false);
        }
      }
    },
    [storeSnapshot.data, t],
  );

  useEffect(() => {
    if (storeSnapshot.data) {
      setInitialLoadPending(false);
    }
  }, [storeSnapshot.data]);

  useEffect(() => {
    void load(false, 'initial');
    const interval = setInterval(
      () => void load(false, 'background'),
      loadFrontendMasterDashboardP2b3Budget().OPERATIONAL_REFRESH_MS,
    );
    return () => clearInterval(interval);
  }, [load]);

  const refresh = useCallback(async () => {
    await load(true, 'manual');
  }, [load]);

  useEffect(() => {
    if (storeSnapshot.fetchError && storeSnapshot.data) {
      setError(null);
    }
  }, [storeSnapshot.fetchError, storeSnapshot.data]);

  return {
    data: storeSnapshot.data,
    projection,
    effectiveOverallStatus,
    loading: initialLoadPending && !storeSnapshot.data,
    error:
      storeSnapshot.fetchError && !storeSnapshot.data
        ? resolveOperationalFetchErrorMessage(storeSnapshot.fetchError, t)
        : error,
    isStale,
    isManualRefreshing,
    isBackgroundRefreshing,
    refresh,
  };
}

/** Badge derivation from operational snapshot — shared with sidebar. */
export function operationalToNavBadgeState(
  data: MasterDashboardOperationalDto | null,
  projection?: OperationalClientProjection | null,
) {
  if (!data) {
    return {
      platformHealthy: false,
      platformCritical: false,
      platformUnknown: true,
      openSupportTickets: 0,
      dimoConnected: true,
      billingAnomaly: false,
    };
  }
  const billing = data.billing;
  const billingAnomaly =
    !!billing &&
    ((billing.reconciliationDrifts ?? 0) > 0 ||
      billing.pastDueSubscriptions > 0 ||
      (billing.stripeSyncErrors ?? 0) > 0);

  const dimo = data.connectivity?.platform;
  const hasFleet = (dimo?.dimoTotal ?? 0) > 0;
  const dimoConnected = !hasFleet || (dimo?.dimoConnected ?? 0) > 0;

  const overall = projection?.effectiveOverallStatus ?? data.overallStatus;
  const nav = mapDashboardOverallToNavState(overall);

  return {
    platformHealthy: nav.platformHealthy,
    platformCritical: nav.platformCritical,
    platformUnknown: nav.platformUnknown,
    openSupportTickets: data.support?.openTickets ?? 0,
    dimoConnected,
    billingAnomaly,
  };
}