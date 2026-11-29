// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '../../test/renderHook';
import { setAuth, clearAuth, type AuthUser } from '../../lib/auth';
import { beginAuthenticatedSession, bumpAuthSessionEpoch, getAuthSessionEpoch } from '../../lib/auth-session-refresh';
import { clearAuthSession } from '../../lib/auth-api-transport';
import {
  __getOperationalVerificationStateForTests,
  __getOperationalCompositionReceiptMsForTests,
  __resetOperationalDashboardForTests,
  __setOperationalDashboardForTests,
  fetchOperationalDashboard,
  getCachedOperationalDashboard,
  getOperationalDashboardSnapshot,
} from './operational-cache';
import { buildOperationalDashboardIdentity } from './operational-identity';
import { fireOperationalAuthReset } from './operational-auth-hook';
import {
  mergeOperationalDashboardDto,
  mergeRetainedCriticalSignals,
  extractRetainedCriticalSignals,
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
      readinessObservedAt: nowIso,
      readinessCollectedInComposition: true,
      monitoringCollectedInComposition: false,
      monitoringHistoricalWindowQueriedInComposition: true,
      alertsLiveCompositionFetch: true,
      incidentsListComplete: false,
    },
    ...partial,
  };
}

function compositionCtx(
  payload: MasterDashboardOperationalDto,
  evaluationNowMs: number,
  receiptMs = evaluationNowMs,
  atResponseReceipt?: boolean,
): OperationalClientProjectionContext {
  const receiptActive = atResponseReceipt ?? false;
  const serverEval = Date.parse(payload.statusEvaluation?.evaluatedAt ?? '');
  return {
    evaluationNowMs,
    compositionReceiptMs: receiptMs,
    serverEvaluatedAtMs: Number.isFinite(serverEval) ? serverEval : null,
    clientFetchAtMs: receiptMs,
    lastAttemptAtMs: receiptMs,
    atResponseReceipt: receiptActive,
    verificationState: receiptActive ? 'VERIFIED' : 'UNVERIFIED',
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
    const healthyBase = dto({ overallStatus: 'healthy', lastKnownCritical: null });
    const healthy = {
      ...healthyBase,
      platformHealth: {
        ...healthyBase.platformHealth!,
        monitoring: { systemHealth: 'ok' },
        alerts: [],
      },
      observations: {
        ...healthyBase.observations,
        monitoringCollectedInComposition: true,
        monitoringObservedAt: healthyBase.generatedAt,
        alertsObservedAt: healthyBase.generatedAt,
      },
    };
    const receipt = Date.parse(healthy.statusEvaluation!.evaluatedAt);
    const ctx = compositionCtx(healthy, receipt, receipt, true);
    const { dto: merged } = mergeOperationalDashboardDto(previous, healthy, ctx);
    expect(merged.lastKnownCritical).toBeNull();
  });

  it('R2-06b independent signal resolution clears only resolved queue signal', () => {
    const previous = dto({
      overallStatus: 'critical',
      lastKnownCritical: {
        summary: 'Monitoring critical',
        affectedComponent: 'Observability',
        observedAt: '2026-06-01T00:00:00.000Z',
        uncertain: false,
      },
    });
    const nowIso = new Date().toISOString();
    const incoming = dto({
      overallStatus: 'warning',
      observations: {
        queueObservedAt: nowIso,
        readinessObservedAt: nowIso,
        monitoringObservedAt: nowIso,
        readinessCollectedInComposition: true,
      },
      platformHealth: {
        generatedAt: nowIso,
        readiness: { status: 'ok' },
        monitoring: { systemHealth: 'critical' },
        queueMonitoring: { availability: 'observed', observedAt: nowIso, scope: 'replica' },
        queues: [],
      },
    });
    const receipt = Date.parse(incoming.statusEvaluation!.evaluatedAt);
    const previousRetained = [
      {
        signalId: 'platform-health-monitoring',
        severity: 'critical' as const,
        summary: 'Monitoring critical',
        affectedComponent: 'Observability',
        sourceObservedAt: '2026-06-01T00:00:00.000Z',
        uncertain: false,
      },
    ];
    const { retained } = mergeOperationalDashboardDto(
      previous,
      incoming,
      compositionCtx(incoming, receipt, receipt, true),
      previousRetained,
    );
    expect(retained.some((r) => r.signalId === 'queue-monitoring')).toBe(false);
    expect(retained.some((r) => r.signalId === 'platform-health-monitoring')).toBe(true);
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
    const receipt = Date.parse('2020-01-01T00:00:00.000Z');
    const projection = projectOperationalDashboardState(
      payload,
      compositionCtx(payload, Date.now(), receipt),
    );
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
    const projection = projectOperationalDashboardState(
      payload,
      compositionCtx(payload, Date.now(), Date.parse(payload.statusEvaluation!.evaluatedAt)),
    );
    expect(projection.effectiveOverallStatus).toBe('unknown');
  });

  it('R2-08b network latency after receipt invalidates provenance-derived current status', () => {
    const serverIso = new Date().toISOString();
    const payload = dto({
      statusEvaluation: {
        aggregate: 'HEALTHY',
        overall: 'healthy',
        coverage: 'COMPLETE',
        evaluatedAt: serverIso,
      },
      observations: { queueObservedAt: serverIso, readinessObservedAt: serverIso },
    });
    const receipt = Date.parse(serverIso) + 120;
    const atReceipt = projectOperationalDashboardState(
      payload,
      compositionCtx(payload, receipt, receipt, true),
    );
    const afterLatency = projectOperationalDashboardState(
      payload,
      compositionCtx(payload, receipt + 500, receipt, false),
    );
    expect(atReceipt.currentStatusExpired).toBe(false);
    expect(afterLatency.currentStatusExpired).toBe(true);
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
    const result = await inFlight;
    expect(result).toBeNull();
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
    const result = await pending;
    expect(result).toBeNull();
    expect(getCachedOperationalDashboard().data?.overallStatus).not.toBe('critical');
  });

  it('EDGE-01 HTTP response receipt is captured after async resolution', async () => {
    vi.useFakeTimers();
    const dispatchAt = new Date('2026-06-01T12:00:00.000Z');
    const responseAt = new Date('2026-06-01T12:00:02.000Z');
    vi.setSystemTime(dispatchAt);
    let resolvePayload!: (value: MasterDashboardOperationalDto) => void;
    apiMock.dashboardOperational.mockReturnValueOnce(
      new Promise((resolve) => {
        resolvePayload = resolve;
      }),
    );
    const pending = fetchOperationalDashboard(true);
    await Promise.resolve();
    vi.setSystemTime(responseAt);
    const responseIso = responseAt.toISOString();
    resolvePayload!(
      dto({
        statusEvaluation: {
          aggregate: 'HEALTHY',
          overall: 'healthy',
          coverage: 'COMPLETE',
          evaluatedAt: responseIso,
        },
        observations: {
          queueObservedAt: responseIso,
          readinessObservedAt: responseIso,
          readinessCollectedInComposition: true,
        },
      }),
    );
    await pending;
    expect(__getOperationalCompositionReceiptMsForTests()).toBe(responseAt.getTime());
    expect(getOperationalDashboardSnapshot().projection?.currentStatusExpired).toBe(false);
    vi.useRealTimers();
  });

  it('EDGE-02 missing incident id does not authoritatively resolve retained incident signal', () => {
    const previous = [
      {
        signalId: 'incident:worker-outage',
        severity: 'critical' as const,
        summary: 'Worker down',
        affectedComponent: 'Workers',
        sourceObservedAt: '2026-01-01T00:00:00.000Z',
        uncertain: false,
      },
    ];
    const incoming = dto({
      incidents: [],
      observations: {
        incidentsListComplete: false,
      },
    });
    const receipt = Date.parse(incoming.statusEvaluation!.evaluatedAt);
    const retained = mergeRetainedCriticalSignals(previous, incoming, compositionCtx(incoming, receipt, receipt, true), {
      platformHealthPartial: false,
      responseSuccessful: true,
    });
    expect(retained.some((r) => r.signalId === 'incident:worker-outage')).toBe(true);
  });

  it('EDGE-03 failure then partial then complete module error lifecycle', () => {
    const healthy = dto({ moduleErrors: {} });
    const partial = dto({ moduleErrors: { platformHealth: 'timeout' } });
    const receipt = Date.parse(healthy.statusEvaluation!.evaluatedAt);
    const afterPartial = mergeOperationalDashboardDto(healthy, partial, compositionCtx(partial, receipt, receipt, true));
    expect(afterPartial.dto.moduleErrors?.platformHealth).toBe('timeout');
    expect(afterPartial.dto.historicalModuleErrors?.platformHealth).toBe('timeout');
    const complete = dto({ moduleErrors: {} });
    const afterComplete = mergeOperationalDashboardDto(
      afterPartial.dto,
      complete,
      compositionCtx(complete, receipt, receipt, true),
      afterPartial.retained,
    );
    expect(afterComplete.dto.moduleErrors?.platformHealth).toBeUndefined();
    expect(afterComplete.dto.historicalModuleErrors?.platformHealth).toBeUndefined();
  });

  it('EDGE-04 partial platform health retains prior observations metadata', () => {
    const previous = dto({
      observations: {
        queueObservedAt: '2026-01-01T00:00:00.000Z',
        readinessObservedAt: '2026-01-01T00:00:00.000Z',
      },
    });
    const partial = dto({
      moduleErrors: { platformHealth: 'timeout' },
      observations: {
        queueObservedAt: new Date().toISOString(),
        readinessObservedAt: new Date().toISOString(),
      },
    });
    const { dto: merged } = mergeOperationalDashboardDto(
      previous,
      partial,
      compositionCtx(partial, Date.now(), Date.now(), true),
    );
    expect(merged.observations?.queueObservedAt).toBe('2026-01-01T00:00:00.000Z');
  });

  it('EDGE-05 queue without counts cannot establish healthy retention', () => {
    const payload = dto({
      platformHealth: {
        generatedAt: new Date().toISOString(),
        readiness: { status: 'ok' },
        queueMonitoring: { availability: 'observed', observedAt: new Date().toISOString(), scope: 'replica' },
        queues: [],
      },
    });
    const receipt = Date.parse(payload.statusEvaluation!.evaluatedAt);
    const retained = extractRetainedCriticalSignals(payload, compositionCtx(payload, receipt, receipt, true));
    expect(retained.filter((r) => r.signalId === 'queue-monitoring')).toHaveLength(0);
  });

  it('R2-16 billing-only access does not fetch operational payload', async () => {
    setAuth('token-d', billingUser, 'refresh-d');
    beginAuthenticatedSession();
    apiMock.dashboardOperational.mockResolvedValueOnce(dto({ overallStatus: 'critical' }));
    const result = await fetchOperationalDashboard(true);
    expect(result).toBeNull();
    expect(apiMock.dashboardOperational).not.toHaveBeenCalled();
  });

  it('SEAL-01 partial platformHealth refresh retains prior composition receipt', async () => {
    vi.useFakeTimers();
    const priorAt = new Date('2026-06-01T10:00:00.000Z');
    const responseAt = new Date('2026-06-01T10:05:00.000Z');
    vi.setSystemTime(priorAt);
    const healthy = dto({
      statusEvaluation: {
        aggregate: 'HEALTHY',
        overall: 'healthy',
        coverage: 'COMPLETE',
        evaluatedAt: priorAt.toISOString(),
      },
    });
    __setOperationalDashboardForTests(healthy, priorAt.getTime(), buildOperationalDashboardIdentity(masterUser));
    const priorReceipt = __getOperationalCompositionReceiptMsForTests();
    vi.setSystemTime(responseAt);
    let resolvePayload!: (value: MasterDashboardOperationalDto) => void;
    apiMock.dashboardOperational.mockReturnValueOnce(
      new Promise((resolve) => {
        resolvePayload = resolve;
      }),
    );
    const pending = fetchOperationalDashboard(true);
    await Promise.resolve();
    resolvePayload!(
      dto({
        moduleErrors: { platformHealth: 'timeout' },
        statusEvaluation: {
          aggregate: 'HEALTHY',
          overall: 'healthy',
          coverage: 'COMPLETE',
          evaluatedAt: responseAt.toISOString(),
        },
      }),
    );
    await pending;
    expect(__getOperationalCompositionReceiptMsForTests()).toBe(priorReceipt);
    expect(__getOperationalVerificationStateForTests()).toBe('UNVERIFIED');
    const projection = getOperationalDashboardSnapshot().projection;
    expect(projection?.compositionVerifiedAtReceipt).toBe(false);
    expect(projection?.currentStatusExpired).toBe(true);
    vi.useRealTimers();
  });

  it('SEAL-02 failed refresh immediately invalidates composition verification', async () => {
    const healthy = dto({ overallStatus: 'healthy' });
    __setOperationalDashboardForTests(healthy, Date.now(), buildOperationalDashboardIdentity(masterUser));
    expect(__getOperationalVerificationStateForTests()).toBe('VERIFIED');
    apiMock.dashboardOperational.mockRejectedValueOnce(new Error('network'));
    await fetchOperationalDashboard(true);
    expect(__getOperationalVerificationStateForTests()).toBe('UNVERIFIED');
    const projection = getOperationalDashboardSnapshot().projection;
    expect(projection?.compositionVerifiedAtReceipt).toBe(false);
    expect(projection?.currentStatusExpired).toBe(true);
    const { result } = renderHook(() => useMasterDashboardOperational());
    expect(result.current.isStale).toBe(true);
  });

  it('SEAL-03 projection tick does not act as unauthorized composition TTL', async () => {
    vi.useFakeTimers();
    const startAt = new Date('2026-06-01T12:00:00.000Z');
    vi.setSystemTime(startAt);
    const responseIso = startAt.toISOString();
    apiMock.dashboardOperational.mockResolvedValueOnce(
      dto({
        statusEvaluation: {
          aggregate: 'HEALTHY',
          overall: 'healthy',
          coverage: 'COMPLETE',
          evaluatedAt: responseIso,
        },
        observations: {
          queueObservedAt: responseIso,
          readinessObservedAt: responseIso,
          readinessCollectedInComposition: true,
        },
      }),
    );
    await fetchOperationalDashboard(true);
    expect(__getOperationalVerificationStateForTests()).toBe('VERIFIED');
    expect(getOperationalDashboardSnapshot().projection?.currentStatusExpired).toBe(false);
    await vi.advanceTimersByTimeAsync(31_000);
    expect(__getOperationalVerificationStateForTests()).toBe('VERIFIED');
    expect(getOperationalDashboardSnapshot().projection?.currentStatusExpired).toBe(false);
    expect(getOperationalDashboardSnapshot().projection?.compositionVerifiedAtReceipt).toBe(true);
    vi.useRealTimers();
  });
});