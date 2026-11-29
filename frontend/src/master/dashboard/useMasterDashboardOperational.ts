import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import {
  fetchOperationalDashboard,
  getOperationalDashboardSnapshot,
  OPERATIONAL_REFRESH_MS,
  subscribeOperationalDashboard,
} from './operational-cache';
import { mapDashboardOverallToNavState } from './operational-status-contract';
import { projectOperationalDashboardState, type OperationalClientProjection } from './operational-projection';
import type { MasterDashboardOperationalDto } from './types';

export interface UseMasterDashboardOperationalResult {
  data: MasterDashboardOperationalDto | null;
  projection: OperationalClientProjection | null;
  effectiveOverallStatus: MasterDashboardOperationalDto['overallStatus'];
  loading: boolean;
  error: string | null;
  isStale: boolean;
  refresh: () => Promise<void>;
}

function presentOverall(
  data: MasterDashboardOperationalDto | null,
  projection: OperationalClientProjection | null,
): MasterDashboardOperationalDto['overallStatus'] {
  return projection?.effectiveOverallStatus ?? data?.overallStatus ?? 'unknown';
}

export function useMasterDashboardOperational(): UseMasterDashboardOperationalResult {
  const storeSnapshot = useSyncExternalStore(
    subscribeOperationalDashboard,
    getOperationalDashboardSnapshot,
    getOperationalDashboardSnapshot,
  );

  const [loading, setLoading] = useState(!storeSnapshot.data);
  const [error, setError] = useState<string | null>(null);
  const [freshnessTick, setFreshnessTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setFreshnessTick((n) => n + 1), 30_000);
    return () => clearInterval(id);
  }, []);

  const projection = useMemo(() => {
    void freshnessTick;
    if (!storeSnapshot.data) return null;
    const now = Date.now();
    return projectOperationalDashboardState(storeSnapshot.data, {
      evaluationNowMs: now,
      clientFetchAtMs: storeSnapshot.fetchedAt,
      lastAttemptAtMs: storeSnapshot.lastAttemptAt,
      evaluationPassActive: now - storeSnapshot.fetchedAt <= 50,
    });
  }, [
    storeSnapshot.data,
    storeSnapshot.fetchedAt,
    storeSnapshot.lastAttemptAt,
    freshnessTick,
  ]);

  const effectiveOverallStatus = presentOverall(storeSnapshot.data, projection);
  const isStale = Boolean(projection?.currentStatusExpired);

  const load = useCallback(async (force = false) => {
    setLoading(true);
    setError(null);
    try {
      await fetchOperationalDashboard(force);
      setError(null);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Dashboard konnte nicht geladen werden';
      if (!storeSnapshot.data) {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  }, [storeSnapshot.data]);

  useEffect(() => {
    void load();
    const interval = setInterval(() => void load(true), OPERATIONAL_REFRESH_MS);
    return () => clearInterval(interval);
  }, [load]);

  const refresh = useCallback(async () => {
    await load(true);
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
    loading: loading && !storeSnapshot.data,
    error: storeSnapshot.fetchError && !storeSnapshot.data ? storeSnapshot.fetchError : error,
    isStale,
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