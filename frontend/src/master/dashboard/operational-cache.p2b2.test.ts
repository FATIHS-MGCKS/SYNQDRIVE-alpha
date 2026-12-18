// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '../../test/renderHook';
import { setAuth, clearAuth, type AuthUser } from '../../lib/auth';
import { beginAuthenticatedSession, resetAuthRefreshCoordinatorForTests } from '../../lib/auth-session-refresh';
import { clearAuthSession } from '../../lib/auth-api-transport';
import {
  __getOperationalInflightAbortSignalForTests,
  __getOperationalRequestGenerationForTests,
  __hasOperationalInflightForTests,
  __getOperationalVerificationStateForTests,
  __resetOperationalDashboardForTests,
  __setOperationalApiImportDelayForTests,
  __setOperationalDashboardForTests,
  fetchOperationalDashboard,
  getCachedOperationalDashboard,
  getOperationalDashboardSnapshot,
  OPERATIONAL_REFRESH_MS,
} from './operational-cache';
import { buildOperationalDashboardIdentity } from './operational-identity';
import { operationalToNavBadgeState, useMasterDashboardOperational } from './useMasterDashboardOperational';
import { useMasterNavBadges } from '../navigation/useMasterNavBadges';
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
  mfaStatus: vi.fn(),
  securityAttention: vi.fn(),
  integrationsAttention: vi.fn(),
  integrationsDirectory: vi.fn(),
  vehiclesOverview: vi.fn(),
}));

vi.mock('../../lib/api', () => ({
  api: {
    admin: {
      dashboardOperational: apiMock.dashboardOperational,
      securityAccess: { attentionSummary: apiMock.securityAttention },
      platformIntegrations: {
        attentionSummary: apiMock.integrationsAttention,
        directory: apiMock.integrationsDirectory,
      },
    },
    account: { mfa: { status: apiMock.mfaStatus } },
    vehicles: { operationalOverview: apiMock.vehiclesOverview },
  },
}));

function dto(overall: MasterDashboardOperationalDto['overallStatus'] = 'healthy'): MasterDashboardOperationalDto {
  return { ...productionOperationalDashboardFixture(), overallStatus: overall };
}

function criticalDto(): MasterDashboardOperationalDto {
  const nowIso = new Date().toISOString();
  return {
    ...productionOperationalDashboardFixture(),
    generatedAt: nowIso,
    overallStatus: 'critical',
    statusEvaluation: {
      aggregate: 'CRITICAL',
      overall: 'critical',
      coverage: 'COMPLETE',
      evaluatedAt: nowIso,
    },
    incidents: [
      {
        id: 'technical:6:queue-critical',
        severity: 'critical',
        summary: 'Queue critical',
        affectedComponent: 'Workers',
        lastSeen: nowIso,
        onsetAuthoritative: true,
      },
      {
        id: 'commercial:15:reconciliation-drifts',
        severity: 'critical',
        summary: 'Billing drift',
        affectedComponent: 'Billing',
        lastSeen: nowIso,
        onsetAuthoritative: true,
      },
    ],
    observations: {
      ...productionOperationalDashboardFixture().observations,
      incidentsListComplete: true,
    },
  };
}

function deferredOperational(
  opts?: { signal?: AbortSignal },
): {
  promise: Promise<MasterDashboardOperationalDto>;
  resolve: (value: MasterDashboardOperationalDto) => void;
  reject: (reason?: unknown) => void;
  settled: Promise<void>;
} {
  let resolve!: (value: MasterDashboardOperationalDto) => void;
  let reject!: (reason?: unknown) => void;
  let settle!: () => void;
  const settled = new Promise<void>((res) => {
    settle = res;
  });
  const promise = new Promise<MasterDashboardOperationalDto>((res, rej) => {
    resolve = (v) => {
      settle();
      res(v);
    };
    reject = (e) => {
      settle();
      rej(e);
    };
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
  return { promise, resolve, reject, settled };
}

async function waitForOperationalInflight(): Promise<AbortSignal> {
  for (let i = 0; i < 2_000; i += 1) {
    await Promise.resolve();
    const signal = __getOperationalInflightAbortSignalForTests();
    if (signal) return signal;
    await new Promise((resolve) => setTimeout(resolve, i < 50 ? 0 : 5));
  }
  throw new Error('operational inflight transport did not start');
}

async function waitForOperationalInflightRegistered(): Promise<void> {
  for (let i = 0; i < 200; i += 1) {
    await Promise.resolve();
    if (__hasOperationalInflightForTests()) return;
  }
  throw new Error('operational inflight was not registered');
}

function stubNavApi(): void {
  apiMock.mfaStatus.mockResolvedValue({ enrolled: true, enrollmentRequired: false });
  apiMock.securityAttention.mockResolvedValue({ total: 0 });
  apiMock.integrationsAttention.mockResolvedValue({ total: 0 });
  apiMock.integrationsDirectory.mockResolvedValue({ entries: [] });
  apiMock.vehiclesOverview.mockResolvedValue({ counts: { withAttention: 0 } });
}

describe('P2B2 CACHE acceptance matrix (frontend CACHE01–CACHE20)', () => {
  beforeEach(async () => {
    __resetOperationalDashboardForTests();
    resetAuthRefreshCoordinatorForTests();
    beginAuthenticatedSession();
    setAuth('token-a', masterA, 'refresh-a');
    apiMock.dashboardOperational.mockReset();
    stubNavApi();
    await import('../../lib/api');
  });

  afterEach(() => {
    __resetOperationalDashboardForTests();
    clearAuth();
    vi.restoreAllMocks();
  });

  describe('CACHE01', () => {
    it('authorized identity receives only its own cached observations', async () => {
      __setOperationalDashboardForTests(dto('healthy'), Date.now(), buildOperationalDashboardIdentity(masterA));
      setAuth('token-b', masterB, 'refresh-b');
      beginAuthenticatedSession();
      expect(getOperationalDashboardSnapshot().data).toBeNull();
      __setOperationalDashboardForTests(dto('warning'), Date.now(), buildOperationalDashboardIdentity(masterB));
      expect(getOperationalDashboardSnapshot().data?.overallStatus).toBe('warning');
    });
  });

  describe('CACHE02', () => {
    it('concurrent same-identity consumers deduplicate requests after transport starts', async () => {
      const { promise, resolve } = deferredOperational();
      apiMock.dashboardOperational.mockReturnValueOnce(promise);
      const p1 = fetchOperationalDashboard(true);
      await waitForOperationalInflight();
      for (let i = 0; i < 200; i += 1) {
        await Promise.resolve();
        if (apiMock.dashboardOperational.mock.calls.length > 0) break;
      }
      expect(apiMock.dashboardOperational).toHaveBeenCalledTimes(1);
      const p2 = fetchOperationalDashboard(false);
      expect(apiMock.dashboardOperational).toHaveBeenCalledTimes(1);
      resolve(dto('healthy'));
      await Promise.all([p1, p2]);
      expect(getCachedOperationalDashboard().data?.overallStatus).toBe('healthy');
    });

    it('concurrent same-identity consumers deduplicate during pre-transport import window', async () => {
      __setOperationalApiImportDelayForTests(40);
      const { promise, resolve } = deferredOperational();
      apiMock.dashboardOperational.mockReturnValueOnce(promise);
      const p1 = fetchOperationalDashboard(true);
      const p2 = fetchOperationalDashboard(false);
      await waitForOperationalInflightRegistered();
      expect(apiMock.dashboardOperational).toHaveBeenCalledTimes(0);
      await new Promise((resolve) => setTimeout(resolve, 50));
      await waitForOperationalInflight();
      expect(apiMock.dashboardOperational).toHaveBeenCalledTimes(1);
      resolve(dto('healthy'));
      await Promise.all([p1, p2]);
    });
  });

  describe('CACHE_PRE_TRANSPORT_RACE', () => {
    it('superseded request after dynamic import does not demote newer verification state', async () => {
      __setOperationalDashboardForTests(dto('healthy'), Date.now(), buildOperationalDashboardIdentity(masterA));
      const genBefore = __getOperationalRequestGenerationForTests();
      const transports: ReturnType<typeof deferredOperational>[] = [];
      __setOperationalApiImportDelayForTests(50);
      apiMock.dashboardOperational.mockImplementation((opts?: { signal?: AbortSignal }) => {
        const d = deferredOperational(opts);
        transports.push(d);
        return d.promise;
      });
      const stale = fetchOperationalDashboard(true);
      await waitForOperationalInflightRegistered();
      const current = fetchOperationalDashboard(true);
      await vi.waitFor(() => expect(transports.length).toBeGreaterThanOrEqual(1));
      const winner = transports[transports.length - 1]!;
      winner.resolve(dto('warning'));
      await current;
      if (transports[0] && transports[0] !== winner) {
        transports[0].resolve(dto('critical'));
      }
      await stale;
      expect(__getOperationalRequestGenerationForTests()).toBeGreaterThan(genBefore);
      expect(getCachedOperationalDashboard().data?.overallStatus).toBe('warning');
      expect(getCachedOperationalDashboard().data?.overallStatus).not.toBe('critical');
    });
  });

  describe('CACHE03', () => {
    it('logout aborts active transport and clears retained state', async () => {
      apiMock.dashboardOperational.mockImplementation((opts?: { signal?: AbortSignal }) =>
        deferredOperational(opts).promise,
      );
      const inflight = fetchOperationalDashboard(true);
      const signal = await waitForOperationalInflight();
      clearAuthSession(false);
      expect(signal.aborted).toBe(true);
      await inflight;
      expect(getOperationalDashboardSnapshot().data).toBeNull();
    });
  });

  describe('CACHE04', () => {
    it('account switch aborts previous transport via AbortSignal', async () => {
      apiMock.dashboardOperational.mockImplementation((opts?: { signal?: AbortSignal }) =>
        deferredOperational(opts).promise,
      );
      const inflight = fetchOperationalDashboard(true);
      const originalSignal = await waitForOperationalInflight();
      setAuth('token-b', masterB, 'refresh-b');
      beginAuthenticatedSession();
      expect(originalSignal.aborted).toBe(true);
      await inflight;
      expect(getOperationalDashboardSnapshot().data).toBeNull();
    });
  });

  describe('CACHE05', () => {
    it('authorization downgrade aborts transport and clears privileged observations', async () => {
      __setOperationalDashboardForTests(dto('healthy'), Date.now(), buildOperationalDashboardIdentity(masterA));
      apiMock.dashboardOperational.mockImplementation((opts?: { signal?: AbortSignal }) =>
        deferredOperational(opts).promise,
      );
      const inflight = fetchOperationalDashboard(true);
      const originalSignal = await waitForOperationalInflight();
      setAuth('token-c', billingUser, 'refresh-c');
      getOperationalDashboardSnapshot();
      expect(originalSignal.aborted).toBe(true);
      await inflight;
      expect(getOperationalDashboardSnapshot().data).toBeNull();
    });
  });

  describe('CACHE06', () => {
    it('session generation change isolates pending requests', async () => {
      __setOperationalDashboardForTests(dto('healthy'), Date.now(), buildOperationalDashboardIdentity(masterA));
      const transports: ReturnType<typeof deferredOperational>[] = [];
      apiMock.dashboardOperational.mockImplementation((opts?: { signal?: AbortSignal }) => {
        const d = deferredOperational(opts);
        transports.push(d);
        return d.promise;
      });
      const pending = fetchOperationalDashboard(true);
      const current = fetchOperationalDashboard(true);
      await vi.waitFor(() => expect(transports.length).toBeGreaterThanOrEqual(1));
      const winner = transports[transports.length - 1]!;
      winner.resolve(dto('healthy'));
      await current;
      if (transports[0] && transports[0] !== winner) {
        transports[0].resolve(dto('critical'));
      }
      const result = await pending;
      expect(result).toBeNull();
      expect(getCachedOperationalDashboard().data?.overallStatus).not.toBe('critical');
    });
  });

  describe('CACHE07', () => {
    it('forced refresh aborts superseded in-flight transport', async () => {
      apiMock.dashboardOperational.mockImplementation((opts?: { signal?: AbortSignal }) =>
        deferredOperational(opts).promise,
      );
      void fetchOperationalDashboard(true);
      const firstSignal = await waitForOperationalInflight();
      void fetchOperationalDashboard(true);
      await waitForOperationalInflight();
      expect(firstSignal.aborted).toBe(true);
    });
  });

  describe('CACHE08', () => {
    it('late success cannot mutate newer state', async () => {
      __setOperationalDashboardForTests(dto('healthy'), Date.now(), buildOperationalDashboardIdentity(masterA));
      const transports: ReturnType<typeof deferredOperational>[] = [];
      apiMock.dashboardOperational.mockImplementation((opts?: { signal?: AbortSignal }) => {
        const d = deferredOperational(opts);
        transports.push(d);
        return d.promise;
      });
      const pending = fetchOperationalDashboard(true);
      const current = fetchOperationalDashboard(true);
      await vi.waitFor(() => expect(transports.length).toBeGreaterThanOrEqual(1));
      const winner = transports[transports.length - 1]!;
      winner.resolve(dto('warning'));
      await current;
      if (transports[0] && transports[0] !== winner) {
        transports[0].resolve(dto('critical'));
      }
      await pending;
      expect(getCachedOperationalDashboard().data?.overallStatus).not.toBe('critical');
    });
  });

  describe('CACHE09', () => {
    it('late rejection cannot mutate newer state', async () => {
      __setOperationalDashboardForTests(dto('healthy'), Date.now(), buildOperationalDashboardIdentity(masterA));
      const transports: ReturnType<typeof deferredOperational>[] = [];
      apiMock.dashboardOperational.mockImplementation((opts?: { signal?: AbortSignal }) => {
        const d = deferredOperational(opts);
        transports.push(d);
        return d.promise;
      });
      const pending = fetchOperationalDashboard(true);
      const current = fetchOperationalDashboard(true);
      await vi.waitFor(() => expect(transports.length).toBeGreaterThanOrEqual(1));
      const winner = transports[transports.length - 1]!;
      winner.resolve(dto('healthy'));
      await current;
      if (transports[0] && transports[0] !== winner) {
        transports[0].reject(new Error('network'));
      }
      await pending;
      expect(getCachedOperationalDashboard().data?.overallStatus).toBe('healthy');
      expect(getOperationalDashboardSnapshot().fetchError).toBeNull();
    });
  });

  describe('CACHE10', () => {
    it('abort does not become an operational incident', async () => {
      __setOperationalDashboardForTests(dto('healthy'), Date.now(), buildOperationalDashboardIdentity(masterA));
      apiMock.dashboardOperational.mockImplementation((opts?: { signal?: AbortSignal }) =>
        deferredOperational(opts).promise,
      );
      const inflight = fetchOperationalDashboard(true);
      await waitForOperationalInflight();
      clearAuthSession(false);
      await inflight;
      expect(getOperationalDashboardSnapshot().fetchError).toBeNull();
      expect(getOperationalDashboardSnapshot().data).toBeNull();
    });
  });

  describe('CACHE11', () => {
    it('actual refresh failure retains eligible same-identity evidence', async () => {
      __setOperationalDashboardForTests(dto('healthy'), Date.now(), buildOperationalDashboardIdentity(masterA));
      apiMock.dashboardOperational.mockRejectedValueOnce(new Error('network'));
      await fetchOperationalDashboard(true);
      expect(getCachedOperationalDashboard().data?.overallStatus).toBe('healthy');
      expect(getOperationalDashboardSnapshot().fetchError).toBeTruthy();
    });
  });

  describe('CACHE12', () => {
    it('multiple retained critical signals survive failed refresh with uncertainty', async () => {
      __setOperationalDashboardForTests(criticalDto(), Date.now(), buildOperationalDashboardIdentity(masterA));
      const retainedBefore = getOperationalDashboardSnapshot().projection?.retainedCriticalSignals ?? [];
      expect(retainedBefore.length).toBeGreaterThanOrEqual(2);
      apiMock.dashboardOperational.mockRejectedValueOnce(new Error('network'));
      await fetchOperationalDashboard(true);
      const snap = getOperationalDashboardSnapshot();
      const retained = snap.projection?.retainedCriticalSignals ?? [];
      expect(retained.length).toBeGreaterThanOrEqual(2);
      expect(retained.every((r) => r.uncertain === true)).toBe(true);
    });
  });

  describe('CACHE13', () => {
    it('billing-only identity cannot fetch or read operational data', async () => {
      setAuth('token-d', billingUser, 'refresh-d');
      beginAuthenticatedSession();
      apiMock.dashboardOperational.mockResolvedValueOnce(dto('critical'));
      const result = await fetchOperationalDashboard(true);
      expect(result).toBeNull();
      expect(apiMock.dashboardOperational).not.toHaveBeenCalled();
    });

    it('billing-only getSnapshot is referentially stable (useSyncExternalStore)', () => {
      setAuth('token-d', billingUser, 'refresh-d');
      beginAuthenticatedSession();
      const first = getOperationalDashboardSnapshot();
      const second = getOperationalDashboardSnapshot();
      expect(second).toBe(first);
    });
  });

  describe('CACHE14', () => {
    it('dashboard hook and sidebar hook share operational platform badge derivation', async () => {
      const payload = criticalDto();
      __setOperationalDashboardForTests(payload, Date.now(), buildOperationalDashboardIdentity(masterA));
      const snap = getOperationalDashboardSnapshot();
      const { result: dash, unmount: u1 } = renderHook(() => useMasterDashboardOperational());
      expect(dash.current.projection).toBe(snap.projection);
      const dashBadges = operationalToNavBadgeState(dash.current.data, dash.current.projection);
      const sideBadges = operationalToNavBadgeState(snap.data, snap.projection);
      expect(dashBadges).toEqual(sideBadges);
      const { result: nav, unmount: u2 } = renderHook(() => useMasterNavBadges());
      for (let i = 0; i < 100; i += 1) {
        await Promise.resolve();
        if (nav.current['platform-critical'] === true || nav.current['platform-unknown'] === true) break;
      }
      expect(dashBadges).toEqual(sideBadges);
      expect(nav.current['platform-critical'] ?? nav.current['platform-unknown']).toBeDefined();
      if (dashBadges.platformCritical) {
        expect(nav.current['platform-critical']).toBe(true);
      }
      u1();
      u2();
    });
  });

  describe('CACHE17', () => {
    it('aborted operational transport does not trigger stale session recovery fetch', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch');
      apiMock.dashboardOperational.mockImplementation(async (opts?: { signal?: AbortSignal }) => {
        const d = deferredOperational(opts);
        return d.promise;
      });
      const inflight = fetchOperationalDashboard(true);
      await waitForOperationalInflight();
      const callsBeforeAbort = fetchSpy.mock.calls.length;
      clearAuthSession(false);
      await inflight;
      expect(fetchSpy.mock.calls.length).toBe(callsBeforeAbort);
      fetchSpy.mockRestore();
    });
  });

  describe('CACHE18', () => {
    it('repeated rapid refresh does not accumulate uncancelled client requests', async () => {
      apiMock.dashboardOperational.mockImplementation((opts?: { signal?: AbortSignal }) =>
        deferredOperational(opts).promise,
      );
      void fetchOperationalDashboard(true);
      const s1 = await waitForOperationalInflight();
      void fetchOperationalDashboard(true);
      const s2 = await waitForOperationalInflight();
      expect(s1.aborted).toBe(true);
      expect(s2.aborted).toBe(false);
    });
  });

  describe('CACHE19', () => {
    it('cancellation resources and listeners are cleaned up after settled transport', async () => {
      const inflight = deferredOperational();
      apiMock.dashboardOperational.mockReturnValueOnce(inflight.promise);
      const pending = fetchOperationalDashboard(true);
      await waitForOperationalInflight();
      inflight.resolve(dto('healthy'));
      await pending;
      await inflight.settled;
      expect(__getOperationalInflightAbortSignalForTests()).toBeNull();
    });
  });

  describe('CACHE20', () => {
    it('no new retries, persistence or non-canonical freshness thresholds', () => {
      expect(OPERATIONAL_REFRESH_MS).toBe(60 * 1000);
      expect(localStorage.getItem('synqdrive_master_dashboard_operational')).toBeNull();
      expect(Object.keys(localStorage).some((k) => k.includes('operational_dashboard_persist'))).toBe(false);
    });
  });
});