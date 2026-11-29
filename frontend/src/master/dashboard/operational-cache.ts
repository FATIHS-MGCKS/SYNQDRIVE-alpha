import type { MasterDashboardOperationalDto } from './types';
import {
  mergeOperationalDashboardDto,
  projectOperationalDashboardState,
  type OperationalClientProjection,
  type RetainedCriticalSignalObservation,
} from './operational-projection';

function primaryLastKnown(
  retained: RetainedCriticalSignalObservation[],
): MasterDashboardOperationalDto['lastKnownCritical'] {
  const critical = retained.filter((r) => r.severity === 'critical');
  const pick = critical[0] ?? retained[0];
  if (!pick) return null;
  return {
    summary: pick.summary,
    affectedComponent: pick.affectedComponent,
    observedAt: pick.sourceObservedAt,
    uncertain: pick.uncertain,
  };
}
import {
  buildOperationalDashboardIdentity,
  canAccessOperationalDashboardCache,
  operationalIdentityKey,
  readOperationalDashboardIdentity,
  type OperationalDashboardIdentity,
} from './operational-identity';
import { registerOperationalAuthReset } from './operational-auth-hook';

const REFRESH_MS = 60 * 1000;
const PROJECTION_TICK_MS = 30_000;

type Listener = () => void;

export interface OperationalDashboardSnapshot {
  data: MasterDashboardOperationalDto | null;
  fetchedAt: number;
  lastAttemptAt: number;
  revision: number;
  projection: OperationalClientProjection | null;
  fetchError: string | null;
  identityKey: string | null;
}

let cached: MasterDashboardOperationalDto | null = null;
let cachedAt = 0;
let lastAttemptAt = 0;
let inflight: Promise<MasterDashboardOperationalDto | null> | null = null;
let requestGeneration = 0;
let boundIdentityKey: string | null = null;
let lastFetchError: string | null = null;
let retainedCriticalSignals: RetainedCriticalSignalObservation[] = [];
let compositionAnchorMs: number | null = null;
const listeners = new Set<Listener>();
let projectionTimer: ReturnType<typeof setInterval> | null = null;

let snapshot: OperationalDashboardSnapshot = {
  data: null,
  fetchedAt: 0,
  lastAttemptAt: 0,
  revision: 0,
  projection: null,
  fetchError: null,
  identityKey: null,
};

function compositionAnchorFromDto(data: MasterDashboardOperationalDto | null): number | null {
  if (!data?.statusEvaluation?.evaluatedAt) return null;
  const ms = Date.parse(data.statusEvaluation.evaluatedAt);
  return Number.isFinite(ms) ? ms : null;
}

function buildProjectionContext(attemptAt: number): {
  evaluationNowMs: number;
  compositionAnchorMs: number | null;
  clientFetchAtMs: number;
  lastAttemptAtMs: number;
} {
  const anchor = compositionAnchorMs;
  return {
    evaluationNowMs: Date.now(),
    compositionAnchorMs: anchor,
    clientFetchAtMs: cachedAt,
    lastAttemptAtMs: attemptAt,
  };
}

function buildProjection(data: MasterDashboardOperationalDto | null, attemptAt: number): OperationalClientProjection | null {
  if (!data) return null;
  return projectOperationalDashboardState(data, buildProjectionContext(attemptAt), retainedCriticalSignals);
}

function ensureProjectionTimer(): void {
  if (projectionTimer != null) return;
  projectionTimer = setInterval(() => {
    if (!cached) return;
    commitSnapshot();
    notify();
  }, PROJECTION_TICK_MS);
}

function commitSnapshot(): void {
  snapshot = {
    data: cached,
    fetchedAt: cachedAt,
    lastAttemptAt,
    revision: snapshot.revision + 1,
    projection: buildProjection(cached, lastAttemptAt),
    fetchError: lastFetchError,
    identityKey: boundIdentityKey,
  };
}

export function subscribeOperationalDashboard(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify(): void {
  listeners.forEach((l) => l());
}

function assertIdentityBoundary(): OperationalDashboardIdentity | null {
  const identity = readOperationalDashboardIdentity();
  const key = identity && canAccessOperationalDashboardCache(identity) ? operationalIdentityKey(identity) : null;

  if (key !== boundIdentityKey) {
    if (boundIdentityKey != null || cached != null) {
      requestGeneration += 1;
      inflight = null;
      cached = null;
      cachedAt = 0;
      lastFetchError = null;
      retainedCriticalSignals = [];
      compositionAnchorMs = null;
    }
    boundIdentityKey = key;
    commitSnapshot();
  } else if (identity && !canAccessOperationalDashboardCache(identity)) {
    requestGeneration += 1;
    inflight = null;
    cached = null;
    cachedAt = 0;
    retainedCriticalSignals = [];
    compositionAnchorMs = null;
    boundIdentityKey = null;
    commitSnapshot();
    return null;
  }

  return identity;
}

/** Stable snapshot for `useSyncExternalStore` — same reference until the store updates. */
export function getOperationalDashboardSnapshot(): OperationalDashboardSnapshot {
  assertIdentityBoundary();
  return snapshot;
}

export function getCachedOperationalDashboard(): {
  data: MasterDashboardOperationalDto | null;
  fetchedAt: number;
  lastAttemptAt: number;
  projection: OperationalClientProjection | null;
  fetchError: string | null;
} {
  assertIdentityBoundary();
  return {
    data: snapshot.data,
    fetchedAt: snapshot.fetchedAt,
    lastAttemptAt: snapshot.lastAttemptAt,
    projection: snapshot.projection,
    fetchError: snapshot.fetchError,
  };
}

export function getOperationalClientProjection(): OperationalClientProjection | null {
  assertIdentityBoundary();
  return snapshot.projection;
}

function commitOperationalDashboard(
  incoming: MasterDashboardOperationalDto,
  identity: OperationalDashboardIdentity,
  requestGen: number,
  dispatchIdentityKey: string,
): void {
  if (requestGen !== requestGeneration) return;
  if (operationalIdentityKey(identity) !== boundIdentityKey) return;
  if (operationalIdentityKey(identity) !== dispatchIdentityKey) return;

  const anchor = compositionAnchorFromDto(incoming) ?? Date.now();
  compositionAnchorMs = anchor;
  const mergeCtx = {
    evaluationNowMs: anchor,
    compositionAnchorMs: anchor,
    clientFetchAtMs: Date.now(),
    lastAttemptAtMs: lastAttemptAt,
  };

  const { dto, retained } = mergeOperationalDashboardDto(cached, incoming, mergeCtx, retainedCriticalSignals);
  retainedCriticalSignals = retained;
  cached = dto as MasterDashboardOperationalDto;
  cachedAt = Date.now();
  lastFetchError = null;
  commitSnapshot();
  ensureProjectionTimer();
  notify();
}

export async function fetchOperationalDashboard(
  force = false,
): Promise<MasterDashboardOperationalDto | null> {
  const identity = assertIdentityBoundary();
  if (!identity || !canAccessOperationalDashboardCache(identity)) {
    return null;
  }

  if (!force && cached && Date.now() - cachedAt < REFRESH_MS) {
    return cached;
  }
  if (inflight) return inflight;

  const requestGen = ++requestGeneration;
  const dispatchIdentityKey = operationalIdentityKey(identity);
  const attemptAt = Date.now();
  lastAttemptAt = attemptAt;

  const { api } = await import('../../lib/api');
  inflight = api.admin
    .dashboardOperational()
    .then((data) => {
      if (requestGen !== requestGeneration) {
        return cached;
      }
      const currentIdentity = readOperationalDashboardIdentity();
      if (!currentIdentity || !canAccessOperationalDashboardCache(currentIdentity)) {
        return null;
      }
      const activeKey = operationalIdentityKey(currentIdentity);
      if (activeKey !== boundIdentityKey || activeKey !== dispatchIdentityKey) {
        return null;
      }
      commitOperationalDashboard(data, currentIdentity, requestGen, dispatchIdentityKey);
      inflight = null;
      return cached;
    })
    .catch((err) => {
      if (requestGen === requestGeneration && operationalIdentityKey(identity) === boundIdentityKey) {
        lastFetchError = err instanceof Error ? err.message : 'Dashboard konnte nicht geladen werden';
        retainedCriticalSignals = retainedCriticalSignals.map((r) => ({ ...r, uncertain: true }));
        if (cached) {
          const primary = primaryLastKnown(retainedCriticalSignals);
          cached = { ...cached, lastKnownCritical: primary ?? cached.lastKnownCritical };
        }
        commitSnapshot();
        notify();
      }
      inflight = null;
      return cached;
    });

  try {
    return await inflight;
  } catch {
    return cached;
  }
}

/** Clears in-memory observations at authentication boundaries. */
export function resetOperationalDashboardAuthBoundary(): void {
  requestGeneration += 1;
  inflight = null;
  cached = null;
  cachedAt = 0;
  lastAttemptAt = 0;
  lastFetchError = null;
  boundIdentityKey = null;
  retainedCriticalSignals = [];
  compositionAnchorMs = null;
  commitSnapshot();
  notify();
}

/** @deprecated Use resetOperationalDashboardAuthBoundary for auth transitions. */
export function invalidateOperationalDashboard(): void {
  resetOperationalDashboardAuthBoundary();
}

export const OPERATIONAL_REFRESH_MS = REFRESH_MS;

/** Test helper — seed cache without network. */
export function __setOperationalDashboardForTests(
  data: MasterDashboardOperationalDto | null,
  fetchedAt = Date.now(),
  identity?: OperationalDashboardIdentity,
): void {
  const id =
    identity ??
    buildOperationalDashboardIdentity({
      id: 'test-user',
      email: 'test@example.com',
      name: 'Test',
      platformRole: 'MASTER_ADMIN',
      membershipRole: 'MASTER_ADMIN',
      organizationId: null,
      organizationName: null,
      permissions: null,
    });
  boundIdentityKey = operationalIdentityKey(id);
  cached = data;
  cachedAt = fetchedAt;
  lastAttemptAt = fetchedAt;
  lastFetchError = null;
  compositionAnchorMs = data ? compositionAnchorFromDto(data) : null;
  if (data) {
    const anchor = compositionAnchorMs ?? fetchedAt;
    const mergeCtx = {
      evaluationNowMs: anchor,
      compositionAnchorMs: anchor,
      clientFetchAtMs: fetchedAt,
      lastAttemptAtMs: fetchedAt,
    };
    const { dto, retained } = mergeOperationalDashboardDto(null, data, mergeCtx, retainedCriticalSignals);
    retainedCriticalSignals = retained;
    cached = dto as MasterDashboardOperationalDto;
  } else {
    retainedCriticalSignals = [];
  }
  commitSnapshot();
  notify();
}

/** Test helper — reset module state. */
registerOperationalAuthReset(resetOperationalDashboardAuthBoundary);

export function __resetOperationalDashboardForTests(): void {
  cached = null;
  cachedAt = 0;
  lastAttemptAt = 0;
  inflight = null;
  requestGeneration = 0;
  boundIdentityKey = null;
  lastFetchError = null;
  retainedCriticalSignals = [];
  compositionAnchorMs = null;
  if (projectionTimer) {
    clearInterval(projectionTimer);
    projectionTimer = null;
  }
  snapshot = {
    data: null,
    fetchedAt: 0,
    lastAttemptAt: 0,
    revision: 0,
    projection: null,
    fetchError: null,
    identityKey: null,
  };
  listeners.clear();
}