import type { MasterDashboardOperationalDto } from './types';
import {
  mergeOperationalDashboardDto,
  projectOperationalDashboardState,
  type OperationalClientProjection,
} from './operational-projection';
import {
  buildOperationalDashboardIdentity,
  canAccessOperationalDashboardCache,
  operationalIdentityKey,
  readOperationalDashboardIdentity,
  type OperationalDashboardIdentity,
} from './operational-identity';
import { registerOperationalAuthReset } from './operational-auth-hook';

const REFRESH_MS = 60 * 1000;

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
let inflightGeneration = 0;
let requestGeneration = 0;
let boundIdentityKey: string | null = null;
let lastFetchError: string | null = null;
const listeners = new Set<Listener>();

let snapshot: OperationalDashboardSnapshot = {
  data: null,
  fetchedAt: 0,
  lastAttemptAt: 0,
  revision: 0,
  projection: null,
  fetchError: null,
  identityKey: null,
};

function buildProjection(
  data: MasterDashboardOperationalDto | null,
  fetchedAt: number,
  attemptAt: number,
  evaluationPassActive = false,
): OperationalClientProjection | null {
  if (!data) return null;
  const now = Date.now();
  return projectOperationalDashboardState(data, {
    evaluationNowMs: now,
    clientFetchAtMs: fetchedAt,
    lastAttemptAtMs: attemptAt,
    evaluationPassActive: evaluationPassActive || now - fetchedAt <= 50,
  });
}

function commitSnapshot(): void {
  snapshot = {
    data: cached,
    fetchedAt: cachedAt,
    lastAttemptAt,
    revision: snapshot.revision + 1,
    projection: buildProjection(cached, cachedAt, lastAttemptAt),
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
  const key = identity ? operationalIdentityKey(identity) : null;
  if (key !== boundIdentityKey) {
    if (boundIdentityKey != null) {
      cached = null;
      cachedAt = 0;
      lastFetchError = null;
    }
    boundIdentityKey = key;
    commitSnapshot();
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
): void {
  if (requestGen !== requestGeneration) return;
  if (operationalIdentityKey(identity) !== boundIdentityKey) return;

  const mergeCtx = {
    evaluationNowMs: Date.now(),
    clientFetchAtMs: Date.now(),
    lastAttemptAtMs: lastAttemptAt,
    evaluationPassActive: true,
  };
  cached = mergeOperationalDashboardDto(cached, incoming, mergeCtx) as MasterDashboardOperationalDto;
  cachedAt = Date.now();
  lastFetchError = null;
  commitSnapshot();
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
  const attemptAt = Date.now();
  lastAttemptAt = attemptAt;

  const { api } = await import('../../lib/api');
  inflightGeneration = requestGen;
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
      if (activeKey !== boundIdentityKey) {
        return null;
      }
      commitOperationalDashboard(data, currentIdentity, requestGen);
      inflight = null;
      return cached;
    })
    .catch((err) => {
      if (requestGen === requestGeneration) {
        lastFetchError = err instanceof Error ? err.message : 'Dashboard konnte nicht geladen werden';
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
  inflightGeneration = 0;
  boundIdentityKey = null;
  lastFetchError = null;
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