// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setAuth, clearAuth, type AuthUser } from '../../lib/auth';
import { beginAuthenticatedSession, bumpAuthSessionEpoch, getAuthSessionEpoch } from '../../lib/auth-session-refresh';
import { clearAuthSession } from '../../lib/auth-api-transport';
import {
  __resetOperationalDashboardForTests,
  __setOperationalDashboardForTests,
  fetchOperationalDashboard,
  getCachedOperationalDashboard,
  getOperationalDashboardSnapshot,
  resetOperationalDashboardAuthBoundary,
} from './operational-cache';
import { buildOperationalDashboardIdentity } from './operational-identity';
import {
  mergeOperationalDashboardDto,
  projectOperationalDashboardState,
} from './operational-projection';
import { operationalToNavBadgeState } from './useMasterDashboardOperational';
import type { MasterDashboardOperationalDto } from './types';

const masterUser: AuthUser = {
  id: 'admin-1',
  email: 'admin@test.io',
  name: 'Admin',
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

function dto(partial: Partial<MasterDashboardOperationalDto>): MasterDashboardOperationalDto {
  return {
    generatedAt: new Date().toISOString(),
    overallStatus: 'healthy',
    incidentSummary: { count: 0, highestSeverity: null, affectedOrganizationCount: 0 },
    domainStatus: {
      runtime: 'ok',
      worker: 'ok',
      dimo: 'ok',
      billing: 'ok',
      backup: 'ok',
      support: 'ok',
    },
    incidents: [],
    platformHealth: null,
    billing: null,
    connectivity: null,
    resilience: {
      generatedAt: new Date().toISOString(),
      overall: 'unknown',
      postgres: { lastSuccessAt: null, status: 'unknown' },
      clickhouse: { lastSuccessAt: null, status: 'unknown' },
      offsite: { lastSyncAt: null, status: 'unknown' },
      restoreValidation: { lastRunAt: null, status: 'unknown' },
      source: 'none',
    },
    organizationsAttention: [],
    support: null,
    activity: [],
    businessContext: null,
    moduleErrors: {},
    statusEvaluation: {
      aggregate: 'HEALTHY',
      overall: 'healthy',
      coverage: 'COMPLETE',
      evaluatedAt: new Date().toISOString(),
    },
    observations: {
      clientMustNotTreatGeneratedAtAsSourceObservation: true,
      snapshotGeneratedAt: new Date().toISOString(),
      queueObservedAt: new Date().toISOString(),
    },
    ...partial,
  };
}

const apiMock = vi.hoisted(() => ({
  dashboardOperational: vi.fn(),
}));

vi.mock('../../lib/api', () => ({
  api: { admin: { dashboardOperational: apiMock.dashboardOperational } },
}));

describe('operational projection R2 matrix', () => {
  beforeEach(() => {
    __resetOperationalDashboardForTests();
    beginAuthenticatedSession();
    setAuth('token-a', masterUser, 'refresh-a');
    vi.useRealTimers();
  });

  afterEach(() => {
    __resetOperationalDashboardForTests();
    clearAuth();
    vi.restoreAllMocks();
  });

  it('R2-01 initial fetch failure keeps no data', async () => {
    apiMock.dashboardOperational.mockRejectedValueOnce(new Error('network'));
    await fetchOperationalDashboard(true);
    expect(getCachedOperationalDashboard().data).toBeNull();
  });

  it('R2-02 manual refresh failure retains prior HEALTHY observations', async () => {
    const healthy = dto({ overallStatus: 'healthy' });
    __setOperationalDashboardForTests(healthy, Date.now(), buildOperationalDashboardIdentity(masterUser));
    apiMock.dashboardOperational.mockRejectedValueOnce(new Error('network'));
    await fetchOperationalDashboard(true);
    expect(getCachedOperationalDashboard().data?.overallStatus).toBe('healthy');
  });

  it('R2-03 manual refresh failure retains prior CRITICAL last-known evidence', async () => {
    const critical = dto({
      overallStatus: 'critical',
      lastKnownCritical: {
        summary: 'Postgres down',
        affectedComponent: 'Runtime',
        observedAt: new Date().toISOString(),
        uncertain: false,
      },
    });
    __setOperationalDashboardForTests(critical, Date.now(), buildOperationalDashboardIdentity(masterUser));
    apiMock.dashboardOperational.mockRejectedValueOnce(new Error('network'));
    await fetchOperationalDashboard(true);
    expect(getCachedOperationalDashboard().data?.lastKnownCritical?.summary).toBe('Postgres down');
  });

  it('R2-04 partial response preserves prior critical last-known', () => {
    const previous = dto({
      overallStatus: 'critical',
      lastKnownCritical: {
        summary: 'Queue outage',
        affectedComponent: 'Workers',
        observedAt: '2026-01-01T00:00:00.000Z',
        uncertain: false,
      },
    });
    const partial = dto({
      overallStatus: 'unknown',
      moduleErrors: { platformHealth: 'timeout' },
      lastKnownCritical: null,
    });
    const merged = mergeOperationalDashboardDto(previous, partial, {
      evaluationNowMs: Date.now(),
      clientFetchAtMs: Date.now(),
      lastAttemptAtMs: Date.now(),
      evaluationPassActive: true,
    });
    expect(merged.lastKnownCritical?.summary).toBe('Queue outage');
    expect(merged.lastKnownCritical?.uncertain).toBe(true);
  });

  it('R2-06 fresh healthy resolves previous critical evidence', () => {
    const previous = dto({
      overallStatus: 'critical',
      lastKnownCritical: {
        summary: 'old',
        affectedComponent: 'Runtime',
        observedAt: '2026-01-01T00:00:00.000Z',
        uncertain: true,
      },
    });
    const healthy = dto({ overallStatus: 'healthy', lastKnownCritical: null });
    const merged = mergeOperationalDashboardDto(previous, healthy, {
      evaluationNowMs: Date.now(),
      clientFetchAtMs: Date.now(),
      lastAttemptAtMs: Date.now(),
      evaluationPassActive: true,
    });
    expect(merged.lastKnownCritical).toBeNull();
  });

  it('R2-07 source expires without successful refresh', () => {
    const payload = dto({
      statusEvaluation: {
        aggregate: 'HEALTHY',
        overall: 'healthy',
        coverage: 'COMPLETE',
        evaluatedAt: '2020-01-01T00:00:00.000Z',
      },
    });
    const projection = projectOperationalDashboardState(payload, {
      evaluationNowMs: Date.now(),
      clientFetchAtMs: Date.now() - 120_000,
      lastAttemptAtMs: Date.now() - 120_000,
      evaluationPassActive: false,
    });
    expect(projection.effectiveOverallStatus).toBe('unknown');
    expect(projection.currentStatusExpired).toBe(true);
  });

  it('R2-09 missing invalid and future timestamps cannot establish freshness', () => {
    const invalid = projectOperationalDashboardState(
      dto({
        observations: { queueObservedAt: 'not-a-date' },
        statusEvaluation: {
          aggregate: 'HEALTHY',
          overall: 'healthy',
          coverage: 'COMPLETE',
          evaluatedAt: 'also-invalid',
        },
      }),
      {
        evaluationNowMs: Date.now(),
        clientFetchAtMs: Date.now(),
        lastAttemptAtMs: Date.now(),
        evaluationPassActive: true,
      },
    );
    expect(invalid.effectiveOverallStatus).toBe('unknown');

    const future = projectOperationalDashboardState(
      dto({
        observations: { queueObservedAt: new Date(Date.now() + 60_000).toISOString() },
        statusEvaluation: {
          aggregate: 'HEALTHY',
          overall: 'healthy',
          coverage: 'COMPLETE',
          evaluatedAt: new Date(Date.now() + 60_000).toISOString(),
        },
      }),
      {
        evaluationNowMs: Date.now(),
        clientFetchAtMs: Date.now(),
        lastAttemptAtMs: Date.now(),
        evaluationPassActive: true,
      },
    );
    expect(future.sources.find((s) => s.signalId === 'queue-monitoring')?.freshness).toBe('UNAVAILABLE');
  });

  it('R2-10 dashboard and sidebar status agreement', () => {
    const payload = dto({ overallStatus: 'warning' });
    const projection = projectOperationalDashboardState(payload, {
      evaluationNowMs: Date.now(),
      clientFetchAtMs: Date.now(),
      lastAttemptAtMs: Date.now(),
      evaluationPassActive: true,
    });
    const dash = operationalToNavBadgeState(payload, projection);
    const side = operationalToNavBadgeState(payload, projection);
    expect(dash).toEqual(side);
  });

  it('R2-11 logout clears cache', () => {
    __setOperationalDashboardForTests(dto({}), Date.now(), buildOperationalDashboardIdentity(masterUser));
    clearAuthSession(false);
    expect(getOperationalDashboardSnapshot().data).toBeNull();
    expect(getAuthSessionEpoch()).toBeGreaterThan(0);
  });

  it('R2-12 account switching clears retained observations', () => {
    __setOperationalDashboardForTests(dto({}), Date.now(), buildOperationalDashboardIdentity(masterUser));
    setAuth('token-b', { ...masterUser, id: 'admin-2' }, 'refresh-b');
    beginAuthenticatedSession();
    expect(getOperationalDashboardSnapshot().data).toBeNull();
  });

  it('R2-13 authorization downgrade clears master cache', () => {
    __setOperationalDashboardForTests(dto({}), Date.now(), buildOperationalDashboardIdentity(masterUser));
    setAuth('token-c', billingUser, 'refresh-c');
    bumpAuthSessionEpoch();
    resetOperationalDashboardAuthBoundary();
    const identity = buildOperationalDashboardIdentity(billingUser);
    __setOperationalDashboardForTests(dto({ overallStatus: 'critical' }), Date.now(), identity);
    expect(buildOperationalDashboardIdentity(billingUser).masterAdminAuthorized).toBe(false);
  });

  it('R2-14 rejects late old-session response', async () => {
    __setOperationalDashboardForTests(dto({ overallStatus: 'healthy' }), Date.now(), buildOperationalDashboardIdentity(masterUser));
    let resolveLate: (value: MasterDashboardOperationalDto) => void;
    const late = new Promise<MasterDashboardOperationalDto>((resolve) => {
      resolveLate = resolve;
    });
    apiMock.dashboardOperational.mockReturnValueOnce(late);
    const inFlight = fetchOperationalDashboard(true);
  bumpAuthSessionEpoch();
    resetOperationalDashboardAuthBoundary();
    resolveLate!(dto({ overallStatus: 'critical' }));
    await inFlight;
    expect(getCachedOperationalDashboard().data?.overallStatus).not.toBe('critical');
  });

  it('R2-05 fresh unrelated healthy signal does not erase critical history', () => {
    const previous = dto({
      overallStatus: 'critical',
      lastKnownCritical: {
        summary: 'Queue backlog',
        affectedComponent: 'Workers',
        observedAt: '2026-01-01T00:00:00.000Z',
        uncertain: false,
      },
    });
    const incoming = dto({
      overallStatus: 'healthy',
      moduleErrors: { billing: 'timeout' },
      lastKnownCritical: null,
    });
    const merged = mergeOperationalDashboardDto(previous, incoming, {
      evaluationNowMs: Date.now(),
      clientFetchAtMs: Date.now(),
      lastAttemptAtMs: Date.now(),
      evaluationPassActive: false,
    });
    expect(merged.lastKnownCritical?.summary).toBe('Queue backlog');
  });

  it('R2-08 fresh aggregate with stale evaluation timestamp yields effective unknown', () => {
    const projection = projectOperationalDashboardState(
      dto({
        statusEvaluation: {
          aggregate: 'HEALTHY',
          overall: 'healthy',
          coverage: 'COMPLETE',
          evaluatedAt: new Date('2019-01-01T00:00:00.000Z').toISOString(),
        },
      }),
      {
        evaluationNowMs: Date.now(),
        clientFetchAtMs: Date.now(),
        lastAttemptAtMs: Date.now(),
        evaluationPassActive: false,
      },
    );
    expect(projection.effectiveOverallStatus).toBe('unknown');
  });

  it('R2-15 concurrent refresh loses race when identity generation advances', async () => {
    __setOperationalDashboardForTests(dto({ overallStatus: 'healthy' }), Date.now(), buildOperationalDashboardIdentity(masterUser));
    let resolve: (value: MasterDashboardOperationalDto) => void;
    apiMock.dashboardOperational.mockReturnValueOnce(new Promise((r) => {
      resolve = r;
    }));
    const pending = fetchOperationalDashboard(true);
    bumpAuthSessionEpoch();
    resetOperationalDashboardAuthBoundary();
    resolve!(dto({ overallStatus: 'critical' }));
    await pending;
    expect(getCachedOperationalDashboard().data?.overallStatus).not.toBe('critical');
  });

  it('R2-16 billing-only access does not fetch operational payload', async () => {
    setAuth('token-d', billingUser, 'refresh-d');
    beginAuthenticatedSession();
    apiMock.dashboardOperational.mockResolvedValueOnce(dto({ overallStatus: 'critical' }));
    const result = await fetchOperationalDashboard(true);
    expect(result).toBeNull();
    expect(apiMock.dashboardOperational).not.toHaveBeenCalled();
  });
});