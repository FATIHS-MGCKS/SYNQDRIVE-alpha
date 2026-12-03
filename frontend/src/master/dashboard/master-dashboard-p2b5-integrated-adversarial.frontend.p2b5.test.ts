// @vitest-environment happy-dom
/**
 * P2B.5 integrated adversarial INT02, INT03, INT09, INT10, INT13, INT14 (frontend behavioral).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OFFICIAL_PRODUCT_LOCALE_CODES } from '../../i18n/locales';
import { translateKey } from '../../i18n/LanguageContext';
import { setAuth, clearAuth, type AuthUser } from '../../lib/auth';
import { beginAuthenticatedSession, resetAuthRefreshCoordinatorForTests } from '../../lib/auth-session-refresh';
import { clearAuthSession } from '../../lib/auth-api-transport';
import {
  __resetOperationalDashboardForTests,
  __setOperationalDashboardForTests,
  fetchOperationalDashboard,
  getOperationalDashboardSnapshot,
} from './operational-cache';
import { buildOperationalDashboardIdentity } from './operational-identity';
import { productionOperationalDashboardFixture } from './master-dashboard-fixtures';
import {
  mergeOperationalDashboardDto,
  extractRetainedCriticalSignals,
  projectOperationalDashboardState,
  type OperationalClientProjectionContext,
} from './operational-projection';
import { operationalToNavBadgeState, useMasterDashboardOperational } from './useMasterDashboardOperational';
import { useMasterNavBadges } from '../navigation/useMasterNavBadges';
import { renderHook } from '../../test/renderHook';
import type { MasterDashboardOperationalDto } from './types';
import { resolveModuleErrorI18nKey } from './module-error-presentation';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { LanguageProvider, translateKey as translateKeyRender } from '../../i18n/LanguageContext';
import { MasterDashboardView } from '../components/MasterDashboardView';

const masterA: AuthUser = {
  id: 'int-a',
  email: 'a@int.test',
  name: 'A',
  platformRole: 'MASTER_ADMIN',
  membershipRole: 'MASTER_ADMIN',
  organizationId: null,
  permissions: null,
};
const masterB: AuthUser = { ...masterA, id: 'int-b', email: 'b@int.test', name: 'B' };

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

function dto(partial: Partial<MasterDashboardOperationalDto> = {}): MasterDashboardOperationalDto {
  const nowIso = new Date().toISOString();
  return productionOperationalDashboardFixture({
    statusEvaluation: {
      aggregate: 'DEGRADED',
      overall: partial.overallStatus ?? 'warning',
      coverage: 'COMPLETE',
      evaluatedAt: nowIso,
    },
    ...partial,
  });
}

/** Plain operational dto (matches operational-projection.r2.test contract semantics). */
function projectionDto(partial: Partial<MasterDashboardOperationalDto>): MasterDashboardOperationalDto {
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

describe('P2B.5 integrated adversarial — frontend (INT02, INT03, INT09, INT10, INT13, INT14)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    __resetOperationalDashboardForTests();
    resetAuthRefreshCoordinatorForTests();
    beginAuthenticatedSession();
    apiMock.mfaStatus.mockResolvedValue({ required: false, enrolled: true });
    apiMock.securityAttention.mockResolvedValue({ openCount: 0 });
    apiMock.integrationsAttention.mockResolvedValue({ openCount: 0 });
    apiMock.integrationsDirectory.mockResolvedValue({ items: [] });
    apiMock.vehiclesOverview.mockResolvedValue({ total: 0 });
  });

  afterEach(() => {
    clearAuth();
    clearAuthSession(false);
    __resetOperationalDashboardForTests();
  });

  it('INT02 — account switch isolates cached and in-flight observations', async () => {
    setAuth('token-a', masterA, 'refresh-a');
    __setOperationalDashboardForTests(dto({ overallStatus: 'critical' }), Date.now(), buildOperationalDashboardIdentity(masterA));
    const hang = new Promise<MasterDashboardOperationalDto>(() => {});
    apiMock.dashboardOperational.mockReturnValue(hang);
    const inflight = fetchOperationalDashboard(true);
    setAuth('token-b', masterB, 'refresh-b');
    beginAuthenticatedSession();
    await inflight;
    const snap = getOperationalDashboardSnapshot();
    expect(snap.data).toBeNull();
    expect(snap.identityKey).toContain(masterB.id);
    expect(snap.identityKey).not.toContain(masterA.id);
  });

  it('INT03 — logout aborts transport without generating false incidents', async () => {
    setAuth('token-a', masterA, 'refresh-a');
    const hang = new Promise<MasterDashboardOperationalDto>(() => {});
    apiMock.dashboardOperational.mockReturnValue(hang);
    const pending = fetchOperationalDashboard(true);
    clearAuthSession(false);
    clearAuth();
    await expect(pending).resolves.toBeNull();
    const snap = getOperationalDashboardSnapshot();
    expect(snap.data).toBeNull();
    expect((snap.projection?.incidents ?? []).length).toBe(0);
  });

  it('INT09 — retained critical observations resolve only through authoritative same-signal evidence', () => {
    const nowIso = new Date().toISOString();
    const previous = projectionDto({
      overallStatus: 'critical',
      platformHealth: {
        generatedAt: nowIso,
        readiness: { status: 'ok' },
        queueMonitoring: { availability: 'observed', observedAt: nowIso, scope: 'replica' },
        queues: [{ queue: 'default', status: 'critical', observation: 'observed' }],
      },
    });
    const healthy = projectionDto({
      overallStatus: 'healthy',
      moduleErrors: { billing: 'timeout' },
      platformHealth: {
        generatedAt: nowIso,
        readiness: { status: 'ok' },
        queueMonitoring: { availability: 'observed', observedAt: nowIso, scope: 'replica' },
        queues: [{ queue: 'default', status: 'healthy', observation: 'observed' }],
      },
    });
    const receipt = Date.parse(healthy.statusEvaluation!.evaluatedAt);
    const ctx = compositionCtx(healthy, receipt, receipt, true);
    const prevRetained = extractRetainedCriticalSignals(previous, ctx);
    expect(prevRetained.some((r) => r.signalId === 'queue-monitoring')).toBe(true);
    const { retained } = mergeOperationalDashboardDto(previous, healthy, ctx, prevRetained);
    expect(retained.some((r) => r.signalId === 'queue-monitoring')).toBe(false);
    expect(healthy.moduleErrors?.billing).toBe('timeout');
  });

  it('INT10 — dashboard and sidebar remain consistent throughout failure and recovery', async () => {
    setAuth('token-a', masterA, 'refresh-a');
    apiMock.dashboardOperational.mockRejectedValueOnce(new Error('network failure'));
  const failDto = dto({ overallStatus: 'warning' });
    await expect(fetchOperationalDashboard(true)).resolves.toBeNull();
    let failSnap = getOperationalDashboardSnapshot();
    expect(failSnap.data).toBeNull();
    expect(failSnap.fetchError).toBeTruthy();

    apiMock.dashboardOperational.mockResolvedValueOnce(failDto);
    await fetchOperationalDashboard(true);
    failSnap = getOperationalDashboardSnapshot();
    const dashFail = renderHook(() => useMasterDashboardOperational());
    const navFail = renderHook(() => useMasterNavBadges());
    const dashBadgesFail = operationalToNavBadgeState(dashFail.result.current.data, dashFail.result.current.projection);
    const sideBadgesFail = operationalToNavBadgeState(failSnap.data, failSnap.projection);
    expect(dashBadgesFail).toEqual(sideBadgesFail);

    const recovered = dto({ overallStatus: 'healthy' });
    apiMock.dashboardOperational.mockResolvedValueOnce(recovered);
    await fetchOperationalDashboard(true);
    const snap = getOperationalDashboardSnapshot();
    const dash = renderHook(() => useMasterDashboardOperational());
    const nav = renderHook(() => useMasterNavBadges());
    const dashBadges = operationalToNavBadgeState(dash.result.current.data, dash.result.current.projection);
    const sideBadges = operationalToNavBadgeState(snap.data, snap.projection);
    expect(dashBadges).toEqual(sideBadges);
    await vi.waitFor(() =>
      expect(nav.result.current['platform-critical'] ?? nav.result.current['platform-unknown']).toBeDefined(),
    );
    expect(snap.data?.overallStatus).toBe('healthy');
  });

  it('INT13 — localized error presentation preserves security semantics in rendered UI', async () => {
    setAuth('token-a', masterA, 'refresh-a');
    const payload = productionOperationalDashboardFixture({
      platformHealth: null,
      moduleErrors: { platformHealth: 'timeout' },
      moduleErrorDetails: {
        platformHealth: {
          code: 'dependency_timeout',
          dependency: 'platformHealth',
          correlationId: '0123456789abcdef',
        },
      },
    });
    __setOperationalDashboardForTests(payload, Date.now(), buildOperationalDashboardIdentity(masterA));
    const container = document.createElement('div');
    const root = createRoot(container);
    localStorage.setItem('synqdrive.locale', 'de');
    await act(async () => {
      root.render(
        createElement(LanguageProvider, {
          children: createElement(MasterDashboardView, { onViewChange: vi.fn() }),
        }),
      );
    });
    const reasonDe = translateKeyRender('de', 'master.dashboard.error.module.dependency_timeout').text;
    const expectedDe = translateKeyRender('de', 'master.dashboard.platformStatus.partialUnavailable', {
      reason: reasonDe,
    }).text;
    expect(container.textContent).toContain(expectedDe);
    expect(container.textContent).not.toContain('Bearer');
    expect(container.textContent).not.toContain('sk_live');
    for (const loc of OFFICIAL_PRODUCT_LOCALE_CODES) {
      const copy = translateKey(loc, resolveModuleErrorI18nKey('timeout')).text;
      expect(copy.length).toBeGreaterThan(3);
    }
    root.unmount();
  });

  it('INT14 — legacy consumers remain compatible with moduleErrors markers', () => {
    const legacy = productionOperationalDashboardFixture({
      moduleErrors: { billing: 'timeout', platformHealth: 'unavailable' },
    });
    const receipt = Date.now();
    const projected = projectOperationalDashboardState(legacy, compositionCtx(legacy, receipt, receipt, true));
    expect(legacy.moduleErrors?.billing).toBe('timeout');
    expect(projected.effectiveOverallStatus).toBeTruthy();
    expect(resolveModuleErrorI18nKey('timeout')).toBe('master.dashboard.error.module.dependency_timeout');
  });
});