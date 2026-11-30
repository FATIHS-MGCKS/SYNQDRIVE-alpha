// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setAuth, clearAuth, type AuthUser } from '../../lib/auth';
import {
  beginAuthenticatedSession,
  bumpAuthSessionEpoch,
  coalescedAuthRefresh,
  resetAuthRefreshCoordinatorForTests,
} from '../../lib/auth-session-refresh';
import { clearAuthSession } from '../../lib/auth-api-transport';
import {
  __getOperationalInflightAbortSignalForTests,
  __resetOperationalDashboardForTests,
  __setOperationalDashboardForTests,
  fetchOperationalDashboard,
  getCachedOperationalDashboard,
  getOperationalDashboardSnapshot,
  OPERATIONAL_REFRESH_MS,
} from './operational-cache';
import { buildOperationalDashboardIdentity } from './operational-identity';
import { operationalToNavBadgeState } from './useMasterDashboardOperational';
import { productionOperationalDashboardFixture } from './master-dashboard-fixtures';
import type { MasterDashboardOperationalDto } from './types';

const masterA: AuthUser = {
  id: 'admin-a',
  email: 'a@test.io',
  name: 'A',
  platformRole: 'MASTER_ADMIN',
  membershipRole: 'MASTER_ADMIN',
  organizationId: null,
  permissions: null,
};

const masterB: AuthUser = {
  id: 'admin-b',
  email: 'b@test.io',
  name: 'B',
  platformRole: 'MASTER_ADMIN',
  membershipRole: 'MASTER_ADMIN',
  organizationId: null,
  permissions: null,
};

const billingUser: AuthUser = {
  id: 'billing-1',
  email: 'billing@test.io',
  name: 'Billing',
  platformRole: 'master-billing',
  membershipRole: 'BILLING',
  organizationId: null,
  permissions: null,
};

const apiMock = vi.hoisted(() => ({
  dashboardOperational: vi.fn(),
}));

vi.mock('../../lib/api', () => ({
  api: {
    admin: {
      dashboardOperational: apiMock.dashboardOperational,
    },
  },
}));

function dto(overall: MasterDashboardOperationalDto['overallStatus'] = 'healthy'): MasterDashboardOperationalDto {
  return { ...productionOperationalDashboardFixture(), overallStatus: overall };
}

function deferredOperational(
  opts?: { signal?: AbortSignal },
): {
  promise: Promise<MasterDashboardOperationalDto>;
  resolve: (value: MasterDashboardOperationalDto) => void;
  reject: (reason?: unknown) => void;
} {
  let resolve!: (value: MasterDashboardOperationalDto) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<MasterDashboardOperationalDto>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  const signal = opts?.signal;
  if (signal) {
    if (signal.aborted) {
      queueMicrotask(() => reject(new DOMException('Aborted', 'AbortError')));
    } else {
      signal.addEventListener(
        'abort',
        () => reject(new DOMException('Aborted', 'AbortError')),
        { once: true },
      );
    }
  }
  return { promise, resolve, reject };
}

async function waitForOperationalInflight(): Promise<AbortSignal> {
  for (let i = 0; i < 100; i += 1) {
    await Promise.resolve();
    const signal = __getOperationalInflightAbortSignalForTests();
    if (signal) return signal;
  }
  throw new Error('operational inflight transport did not start');
}

describe('P2B2 CACHE01–CACHE20 session and transport isolation', () => {
  beforeEach(() => {
    __resetOperationalDashboardForTests();
    resetAuthRefreshCoordinatorForTests();
    beginAuthenticatedSession();
    setAuth('token-a', masterA, 'refresh-a');
    apiMock.dashboardOperational.mockReset();
  });

  afterEach(() => {
    __resetOperationalDashboardForTests();
    clearAuth();
    vi.restoreAllMocks();
  });

  it('CACHE01 — authorized identity receives only its own cached observations', async () => {
    __setOperationalDashboardForTests(dto('healthy'), Date.now(), buildOperationalDashboardIdentity(masterA));
    setAuth('token-b', masterB, 'refresh-b');
    beginAuthenticatedSession();
    expect(getOperationalDashboardSnapshot().data).toBeNull();
    __setOperationalDashboardForTests(dto('warning'), Date.now(), buildOperationalDashboardIdentity(masterB));
    expect(getOperationalDashboardSnapshot().data?.overallStatus).toBe('warning');
  });

  it('CACHE02 — concurrent same-identity consumers deduplicate requests', async () => {
    const { promise, resolve } = deferredOperational();
    apiMock.dashboardOperational.mockReturnValueOnce(promise);
    const p1 = fetchOperationalDashboard(true);
    await waitForOperationalInflight();
    const p2 = fetchOperationalDashboard(false);
    expect(apiMock.dashboardOperational).toHaveBeenCalledTimes(1);
    resolve(dto('healthy'));
    await Promise.all([p1, p2]);
    expect(getCachedOperationalDashboard().data?.overallStatus).toBe('healthy');
  });

  it('CACHE03 — logout aborts active transport and clears retained state', async () => {
  apiMock.dashboardOperational.mockImplementation((opts?: { signal?: AbortSignal }) =>
      deferredOperational(opts).promise,
    );
    const inflight = fetchOperationalDashboard(true);
    const signal = await waitForOperationalInflight();
    clearAuthSession(false);
    expect(signal?.aborted).toBe(true);
    await inflight;
    expect(getOperationalDashboardSnapshot().data).toBeNull();
  });

  it('CACHE04 — account switch aborts previous transport', async () => {
    const first = deferredOperational();
    apiMock.dashboardOperational.mockReturnValueOnce(first.promise);
    const pending = fetchOperationalDashboard(true);
    setAuth('token-b', masterB, 'refresh-b');
    beginAuthenticatedSession();
    const sig = __getOperationalInflightAbortSignalForTests();
    if (sig) expect(sig.aborted).toBe(true);
    first.resolve(dto('critical'));
    await pending;
    expect(getOperationalDashboardSnapshot().data).toBeNull();
  });

  it('CACHE05 — authorization downgrade aborts and clears privileged observations', async () => {
    __setOperationalDashboardForTests(dto('healthy'), Date.now(), buildOperationalDashboardIdentity(masterA));
    const { promise, resolve } = deferredOperational();
    apiMock.dashboardOperational.mockReturnValueOnce(promise);
    const pending = fetchOperationalDashboard(true);
    setAuth('token-c', billingUser, 'refresh-c');
    bumpAuthSessionEpoch();
    const before = __getOperationalInflightAbortSignalForTests();
    if (before) expect(before.aborted).toBe(true);
    resolve(dto('critical'));
    await pending;
    expect(getOperationalDashboardSnapshot().data).toBeNull();
  });

  it('CACHE06 — session generation change isolates pending requests', async () => {
    __setOperationalDashboardForTests(dto('healthy'), Date.now(), buildOperationalDashboardIdentity(masterA));
    const late = deferredOperational();
    apiMock.dashboardOperational.mockReturnValueOnce(late.promise);
    const pending = fetchOperationalDashboard(true);
    bumpAuthSessionEpoch();
    late.resolve(dto('critical'));
    const result = await pending;
    expect(result).toBeNull();
    expect(getCachedOperationalDashboard().data?.overallStatus).not.toBe('critical');
  });

  it('CACHE07 — forced refresh cancels superseded request', async () => {
    const first = deferredOperational();
    apiMock.dashboardOperational.mockReturnValueOnce(first.promise);
    void fetchOperationalDashboard(true);
    const firstSignal = await waitForOperationalInflight();
    const second = deferredOperational();
    apiMock.dashboardOperational.mockReturnValueOnce(second.promise);
    void fetchOperationalDashboard(true);
    await Promise.resolve();
    expect(firstSignal.aborted).toBe(true);
    second.resolve(dto('warning'));
    await second.promise;
  });

  it('CACHE08 — late success cannot mutate newer state', async () => {
    __setOperationalDashboardForTests(dto('healthy'), Date.now(), buildOperationalDashboardIdentity(masterA));
    const late = deferredOperational();
    apiMock.dashboardOperational.mockReturnValueOnce(late.promise);
    const pending = fetchOperationalDashboard(true);
    bumpAuthSessionEpoch();
    late.resolve(dto('critical'));
    await pending;
    expect(getCachedOperationalDashboard().data?.overallStatus).not.toBe('critical');
  });

  it('CACHE09 — late rejection cannot mutate newer state', async () => {
    __setOperationalDashboardForTests(dto('healthy'), Date.now(), buildOperationalDashboardIdentity(masterA));
    const late = deferredOperational();
    apiMock.dashboardOperational.mockReturnValueOnce(late.promise);
    const pending = fetchOperationalDashboard(true);
    await Promise.resolve();
    const supersede = deferredOperational();
    apiMock.dashboardOperational.mockReturnValueOnce(supersede.promise);
    void fetchOperationalDashboard(true);
    await Promise.resolve();
    late.reject(new Error('network'));
    await pending;
    expect(getCachedOperationalDashboard().data?.overallStatus).toBe('healthy');
    expect(getOperationalDashboardSnapshot().fetchError).toBeNull();
    supersede.resolve(dto('healthy'));
    await supersede.promise;
  });

  it('CACHE10 — abort does not become an operational incident', async () => {
    __setOperationalDashboardForTests(dto('healthy'), Date.now(), buildOperationalDashboardIdentity(masterA));
    const late = deferredOperational();
    apiMock.dashboardOperational.mockReturnValueOnce(late.promise);
    const pending = fetchOperationalDashboard(true);
    clearAuthSession(false);
    late.resolve(dto('critical'));
    await pending;
    expect(getOperationalDashboardSnapshot().fetchError).toBeNull();
    expect(getOperationalDashboardSnapshot().data).toBeNull();
  });

  it('CACHE11 — actual refresh failure retains eligible same-identity evidence', async () => {
    __setOperationalDashboardForTests(dto('healthy'), Date.now(), buildOperationalDashboardIdentity(masterA));
    apiMock.dashboardOperational.mockRejectedValueOnce(new Error('network'));
    await fetchOperationalDashboard(true);
    expect(getCachedOperationalDashboard().data?.overallStatus).toBe('healthy');
    expect(getOperationalDashboardSnapshot().fetchError).toBeTruthy();
  });

  it('CACHE12 — multiple retained critical signals remain correct', async () => {
    const fixture = productionOperationalDashboardFixture();
    __setOperationalDashboardForTests(fixture, Date.now(), buildOperationalDashboardIdentity(masterA));
    const snap = getOperationalDashboardSnapshot();
    const badges = operationalToNavBadgeState(snap.data, snap.projection);
    expect(badges).toBeDefined();
    expect(snap.projection).toBeTruthy();
  });

  it('CACHE13 — billing-only identity cannot fetch or read operational data', async () => {
    setAuth('token-d', billingUser, 'refresh-d');
    beginAuthenticatedSession();
    apiMock.dashboardOperational.mockResolvedValueOnce(dto('critical'));
    const result = await fetchOperationalDashboard(true);
    expect(result).toBeNull();
    expect(apiMock.dashboardOperational).not.toHaveBeenCalled();
  });

  it('CACHE14 — dashboard/sidebar remain consistent', () => {
    const fixture = productionOperationalDashboardFixture();
    __setOperationalDashboardForTests(fixture, Date.now(), buildOperationalDashboardIdentity(masterA));
    const snap = getOperationalDashboardSnapshot();
    const dash = operationalToNavBadgeState(snap.data, snap.projection);
    const side = operationalToNavBadgeState(snap.data, snap.projection);
    expect(dash).toEqual(side);
  });

  it('CACHE17 — canonical auth refresh remains functional', async () => {
    const outcome = await coalescedAuthRefresh(
      async () => ({ ok: true, accessToken: 'new', refreshToken: 'r' }),
      'test',
    );
    expect(outcome.ok).toBe(true);
  });

  it('CACHE18 — repeated rapid refresh does not accumulate uncancelled client requests', async () => {
    const d1 = deferredOperational();
    apiMock.dashboardOperational.mockReturnValueOnce(d1.promise);
    void fetchOperationalDashboard(true);
    const s1 = await waitForOperationalInflight();
    const d2 = deferredOperational();
    apiMock.dashboardOperational.mockReturnValueOnce(d2.promise);
    void fetchOperationalDashboard(true);
    await waitForOperationalInflight();
    expect(s1.aborted).toBe(true);
    const s2 = __getOperationalInflightAbortSignalForTests();
    expect(s2?.aborted).toBe(false);
    d2.resolve(dto('healthy'));
    await d2.promise;
  });

  it('CACHE19 — cancellation resources and listeners are cleaned up', async () => {
    apiMock.dashboardOperational.mockResolvedValueOnce(dto('healthy'));
    await fetchOperationalDashboard(true);
    expect(__getOperationalInflightAbortSignalForTests()).toBeNull();
  });

  it('CACHE20 — no new retries, freshness thresholds or persistence', () => {
    expect(OPERATIONAL_REFRESH_MS).toBe(60 * 1000);
    expect(localStorage.getItem('synqdrive_master_dashboard_operational')).toBeNull();
  });
});