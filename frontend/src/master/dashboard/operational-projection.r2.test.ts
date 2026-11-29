// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '../../test/renderHook';
import { setAuth, clearAuth, type AuthUser } from '../../lib/auth';
import { beginAuthenticatedSession, bumpAuthSessionEpoch, getAuthSessionEpoch } from '../../lib/auth-session-refresh';
import { clearAuthSession } from '../../lib/auth-api-transport';
import {
  __resetOperationalDashboardForTests,
  __setOperationalDashboardForTests,
  fetchOperationalDashboard,
  getCachedOperationalDashboard,
  getOperationalDashboardSnapshot,
} from './operational-cache';
import { buildOperationalDashboardIdentity } from './operational-identity';
import {
  mergeOperationalDashboardDto,
  projectOperationalDashboardState,
  type OperationalClientProjectionContext,
} from './operational-projection';
import { operationalToNavBadgeState, useMasterDashboardOperational } from './useMasterDashboardOperational';
import { useMasterNavBadges } from '../navigation/useMasterNavBadges';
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
  const nowIso = new Date().toISOString();
  return {
    generatedAt: nowIso,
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
    platformHealth: {
      generatedAt: nowIso,
      readiness: { status: 'ok' },
      queueMonitoring: { availability: 'observed', observedAt: nowIso, scope: 'replica' },
      queues: [],
      statusEvaluation: {
        aggregate: 'HEALTHY',
        overall: 'healthy',
        coverage: 'COMPLETE',
        evaluatedAt: nowIso,
      },
    },
    billing: null,
    connectivity: null,
    resilience: {
      generatedAt: nowIso,
      overall: 'healthy',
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
      evaluatedAt: nowIso,
    },
    observations: {
      clientMustNotTreatGeneratedAtAsSourceObservation: true,
      snapshotGeneratedAt: nowIso,
      queueObservedAt: nowIso,
      readinessCollectedInComposition: true,
      monitoringHistoricalWindowQueriedInComposition: true,
      alertsLiveCompositionFetch: true,
    },
    ...partial,
  };
}

function compositionCtx(
  payload: MasterDashboardOperationalDto,
  evaluationNowMs: number,
): OperationalClientProjectionContext {
  const anchor = Date.parse(payload.statusEvaluation?.evaluatedAt ?? '') || evaluationNowMs;
  return {
    evaluationNowMs,
    compositionAnchorMs: anchor,
    clientFetchAtMs: evaluationNowMs,
    lastAttemptAtMs: evaluationNowMs,
  };
}

const apiMock = vi.hoisted(() => ({
  dashboardOperational: vi.fn(),
}));

vi.mock('../../lib/api', () => ({
  api: {
    admin: {
      dashboardOperational: apiMock.dashboardOperational,
      securityAccess: { attentionSummary: vi.fn().mockResolvedValue({ total: 0 }) },
      platformIntegrations: {
        attentionSummary: vi.fn().mockResolvedValue({ total: 0 }),
        directory: vi.fn().mockResolvedValue({ entries: [] }),
      },
    },
    account: { mfa: { status: vi.fn().mockResolvedValue({ enrolled: true }) } },
    vehicles: { operationalOverview: vi.fn().mockResolvedValue({ counts: { withAttention: 0 } }) },
  },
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
    const ctx = compositionCtx(partial, Date.parse(partial.statusEvaluation!.evaluatedAt));
    const { dto: merged } = mergeOperationalDashboardDto(previous, partial, ctx);
    expect(merged.lastKnownCritical?.summary).toBe('Queue outage');
    expect(merged.lastKnownCritical?.uncertain).toBe(true);
  });

  it('R2-05 fresh unrelated healthy evidence does not erase critical history', () => {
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
    const ctx = compositionCtx(incoming, Date.parse(incoming.statusEvaluation!.evaluatedAt));
    const { dto: merged } = mergeOperationalDashboardDto(previous, incoming, ctx);
    expect(merged.lastKnownCritical?.summary).toBe('Queue backlog');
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
    const ctx = compositionCtx(healthy, Date.parse(healthy.statusEvaluation!.evaluatedAt));
    const { dto: merged } = mergeOperationalDashboardDto(previous, healthy, ctx);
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
    const anchor = Date.parse('2020-01-01T00:00:00.000Z');
    const projection = projectOperationalDashboardState(payload, {
      evaluationNowMs: Date.now(),
      compositionAnchorMs: anchor,
      clientFetchAtMs: Date.now() - 120_000,
      lastAttemptAtMs: Date.now() - 120_000,
    });
    expect(projection.effectiveOverallStatus).toBe('unknown');
    expect(projection.currentStatusExpired).toBe(true);
  });

  it('R2-08 fresh aggregate with stale underlying source yields effective unknown', () => {
    const payload = dto({
      statusEvaluation: {
        aggregate: 'HEALTHY',
        overall: 'healthy',
        coverage: 'COMPLETE',
        evaluatedAt: new Date('2019-01-01T00:00:00.000Z').toISOString(),
      },
      observations: {
        queueObservedAt: new Date('2019-01-01T00:00:00.000Z').toISOString(),
      },
    });
    const anchor = Date.parse(payload.statusEvaluation!.evaluatedAt);
    const projection = projectOperationalDashboardState(payload, {
      evaluationNowMs: Date.now(),
      compositionAnchorMs: anchor,
      clientFetchAtMs: Date.now(),
      lastAttemptAtMs: Date.now(),
    });
    expect(projection.effectiveOverallStatus).toBe('unknown');
  });

  it('R2-09 missing invalid and future timestamps cannot establish freshness', () => {
    const invalidPayload = dto({
      observations: { queueObservedAt: 'not-a-date' },
      statusEvaluation: {
        aggregate: 'HEALTHY',
        overall: 'healthy',
        coverage: 'COMPLETE',
        evaluatedAt: 'also-invalid',
      },
    });
    const invalid = projectOperationalDashboardState(
      invalidPayload,
      compositionCtx(invalidPayload, Date.now()),
    );
    expect(invalid.effectiveOverallStatus).toBe('unknown');

    const futureIso = new Date(Date.now() + 60_000).toISOString();
    const futurePayload = dto({
      observations: { queueObservedAt: futureIso },
      statusEvaluation: {
        aggregate: 'HEALTHY',
        overall: 'healthy',
        coverage: 'COMPLETE',
        evaluatedAt: futureIso,
      },
    });
    const future = projectOperationalDashboardState(
      futurePayload,
      compositionCtx(futurePayload, Date.now()),
    );
    expect(future.sources.find((s) => s.signalId === 'queue-monitoring')?.freshness).toBe('UNAVAILABLE');
  });

  it('R2-10 dashboard and sidebar consumers share authoritative snapshot projection', () => {
    const payload = dto({
      overallStatus: 'warning',
      statusEvaluation: {
        aggregate: 'DEGRADED',
        overall: 'warning',
        coverage: 'INCOMPLETE',
        evaluatedAt: new Date().toISOString(),
      },
    });
    __setOperationalDashboardForTests(payload, Date.now(), buildOperationalDashboardIdentity(masterUser));
    const snap = getOperationalDashboardSnapshot();

    const { result: dash } = renderHook(() => useMasterDashboardOperational());
    expect(dash.current.projection).toBe(snap.projection);

    const dashBadges = operationalToNavBadgeState(dash.current.data, dash.current.projection);
    const sideBadges = operationalToNavBadgeState(snap.data, snap.projection);
    expect(dashBadges).toEqual(sideBadges);

    const { result: nav } = renderHook(() => useMasterNavBadges());
    expect(nav.current['platform-critical'] ?? nav.current['platform-unknown']).toBeDefined();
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

  it('R2-13 authorization downgrade clears master cache without manual reset', async () => {
    __setOperationalDashboardForTests(dto({}), Date.now(), buildOperationalDashboardIdentity(masterUser));
    setAuth('token-c', billingUser, 'refresh-c');
    bumpAuthSessionEpoch();
    await fetchOperationalDashboard(true);
    expect(getOperationalDashboardSnapshot().data).toBeNull();
    expect(buildOperationalDashboardIdentity(billingUser)!.masterAdminAuthorized).toBe(false);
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
    resolveLate!(dto({ overallStatus: 'critical' }));
    await inFlight;
    expect(getCachedOperationalDashboard().data?.overallStatus).not.toBe('critical');
  });

  it('R2-15 concurrent refresh loses race when identity generation advances', async () => {
    __setOperationalDashboardForTests(dto({ overallStatus: 'healthy' }), Date.now(), buildOperationalDashboardIdentity(masterUser));
    let resolve: (value: MasterDashboardOperationalDto) => void;
    apiMock.dashboardOperational.mockReturnValueOnce(new Promise((r) => {
      resolve = r;
    }));
    const pending = fetchOperationalDashboard(true);
    bumpAuthSessionEpoch();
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