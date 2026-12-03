// @vitest-environment happy-dom
/**
 * P2B.3 TIME21 — the real dashboard consumer (`useMasterDashboardOperational`) and the real sidebar
 * consumer (`useMasterNavBadges`) stay consistent across timeout, retained-critical, recovery and
 * auth-boundary transitions (CACHE14 harness pattern).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '../../test/renderHook';
import { setAuth, clearAuth, type AuthUser } from '../../lib/auth';
import { beginAuthenticatedSession, resetAuthRefreshCoordinatorForTests } from '../../lib/auth-session-refresh';
import { clearAuthSession } from '../../lib/auth-api-transport';
import {
  OPERATIONAL_REQUEST_DEADLINE_I18N_KEY,
  __resetOperationalDashboardForTests,
  __setOperationalRequestDeadlineForTests,
  fetchOperationalDashboard,
  getOperationalDashboardSnapshot,
} from './operational-cache';
import { operationalToNavBadgeState, useMasterDashboardOperational } from './useMasterDashboardOperational';
import { useMasterNavBadges, type MasterNavBadges } from '../navigation/useMasterNavBadges';
import { productionOperationalDashboardFixture } from './master-dashboard-fixtures';
import type { MasterDashboardOperationalDto } from './types';

const masterA: AuthUser = {
  id: 'parity-a',
  email: 'a@parity.test',
  name: 'A',
  platformRole: 'MASTER_ADMIN',
  membershipRole: 'MASTER_ADMIN',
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

function nowEvaluated(overall: MasterDashboardOperationalDto['overallStatus'], aggregate: string) {
  const nowIso = new Date().toISOString();
  return {
    generatedAt: nowIso,
    overallStatus: overall,
    statusEvaluation: { aggregate, overall, coverage: 'COMPLETE', evaluatedAt: nowIso },
  } as Partial<MasterDashboardOperationalDto>;
}

function criticalDto(): MasterDashboardOperationalDto {
  const nowIso = new Date().toISOString();
  return productionOperationalDashboardFixture({
    ...nowEvaluated('critical', 'CRITICAL'),
    support: { openTickets: 5, criticalOpen: 1, newest: [] },
    incidentSummary: { count: 1, highestSeverity: 'critical', affectedOrganizationCount: 0 },
    platformHealth: {
      overallStatus: 'critical',
      readiness: { status: 'ok', checks: {} },
      queueMonitoring: { availability: 'observed', observedAt: nowIso },
      queues: [{ queue: 'q', status: 'critical', failed: 2, observation: 'observed' }],
      statusEvaluation: { aggregate: 'CRITICAL', overall: 'critical', coverage: 'COMPLETE', evaluatedAt: nowIso },
    } as MasterDashboardOperationalDto['platformHealth'],
    incidents: [
      {
        id: 'source:workers-queue-critical',
        severity: 'critical',
        summary: 'Queue critical',
        affectedComponent: 'Workers',
        lastSeen: nowIso,
        onsetAuthoritative: true,
      },
    ],
    observations: {
      ...productionOperationalDashboardFixture().observations,
      incidentsListComplete: true,
      queueObservedAt: nowIso,
      readinessObservedAt: nowIso,
      readinessCollectedInComposition: true,
    },
  } as Partial<MasterDashboardOperationalDto>);
}

function billingTimeoutDto(): MasterDashboardOperationalDto {
  return productionOperationalDashboardFixture({
    ...nowEvaluated('warning', 'DEGRADED'),
    billing: null,
    support: { openTickets: 12, criticalOpen: 0, newest: [] },
    incidents: [],
    moduleErrors: { billing: 'timeout' },
  } as Partial<MasterDashboardOperationalDto>);
}

function healthyDto(): MasterDashboardOperationalDto {
  return productionOperationalDashboardFixture({
    ...nowEvaluated('healthy', 'HEALTHY'),
    billing: {
      mrr: 900,
      activeSubscriptions: 3,
      trialingSubscriptions: 0,
      pastDueSubscriptions: 0,
      openInvoices: 0,
      missingPaymentMethods: 0,
      stripeSyncErrors: 0,
      failedPayments: 0,
      reconciliationDrifts: 0,
      failedEmailDeliveries: 0,
      mrrIncomplete: false,
    },
    support: { openTickets: 0, criticalOpen: 0, newest: [] },
    incidents: [],
    moduleErrors: {},
  } as Partial<MasterDashboardOperationalDto>);
}

/** Mirrors the sidebar badge contract: the sidebar may never disagree with the dashboard derivation. */
function expectedSidebarPlatformBadges(state: ReturnType<typeof operationalToNavBadgeState>): MasterNavBadges {
  const badges: MasterNavBadges = {};
  if (state.platformUnknown && !state.platformCritical) badges['platform-unknown'] = true;
  else if (state.platformCritical) badges['platform-critical'] = true;
  else if (!state.platformHealthy && !state.platformUnknown) badges['platform-critical'] = true;
  if (state.openSupportTickets > 0) {
    badges['support-count'] = state.openSupportTickets > 9 ? '9+' : state.openSupportTickets;
  }
  if (state.billingAnomaly) badges['billing-anomaly'] = true;
  return badges;
}

function platformSubset(badges: MasterNavBadges): MasterNavBadges {
  const out: MasterNavBadges = {};
  for (const key of ['platform-unknown', 'platform-critical', 'support-count', 'billing-anomaly'] as const) {
    if (badges[key] !== undefined) out[key] = badges[key];
  }
  return out;
}

describe('P2B.3 TIME21 dashboard ↔ sidebar consumer parity', () => {
  beforeEach(async () => {
    __resetOperationalDashboardForTests();
    resetAuthRefreshCoordinatorForTests();
    beginAuthenticatedSession();
    setAuth('token-a', masterA, 'refresh-a');
    apiMock.dashboardOperational.mockReset();
    apiMock.mfaStatus.mockResolvedValue({ enrolled: true, enrollmentRequired: false });
    apiMock.securityAttention.mockResolvedValue({ total: 0 });
    apiMock.integrationsAttention.mockResolvedValue({ total: 0 });
    apiMock.integrationsDirectory.mockResolvedValue({ entries: [] });
    apiMock.vehiclesOverview.mockResolvedValue({ counts: { withAttention: 0 } });
    __setOperationalRequestDeadlineForTests(120);
    await import('../../lib/api');
  });

  afterEach(() => {
    __setOperationalRequestDeadlineForTests(null);
    __resetOperationalDashboardForTests();
    clearAuth();
    vi.restoreAllMocks();
  });

  it('TIME21 / SEC14 dependency timeout, retained critical, recovery and auth reset keep real dashboard and sidebar consumers consistent', async () => {
    apiMock.dashboardOperational.mockResolvedValue(criticalDto());
    await fetchOperationalDashboard(true);

    const dash = renderHook(() => useMasterDashboardOperational());
    const nav = renderHook(() => useMasterNavBadges());

    const assertParity = async (label: string) => {
      await vi.waitFor(() => {
        const snap = getOperationalDashboardSnapshot();
        expect(dash.result.current.data, label).toBe(snap.data);
        expect(dash.result.current.projection, label).toBe(snap.projection);
        const dashState = operationalToNavBadgeState(dash.result.current.data, dash.result.current.projection);
        expect(platformSubset(nav.result.current), label).toEqual(expectedSidebarPlatformBadges(dashState));
      });
      return operationalToNavBadgeState(dash.result.current.data, dash.result.current.projection);
    };

    const initial = await assertParity('initial critical');
    expect(initial.platformCritical).toBe(true);
    expect(nav.result.current['platform-critical']).toBe(true);

    // 1) Dependency timeout: server marks billing timeout; observations from other modules flow to both.
    apiMock.dashboardOperational.mockResolvedValue(billingTimeoutDto());
    await fetchOperationalDashboard(true);
    const afterTimeout = await assertParity('dependency timeout');
    expect(dash.result.current.data?.moduleErrors.billing).toBe('timeout');
    expect(dash.result.current.data?.billing).toBeNull();
    expect(afterTimeout.billingAnomaly).toBe(false);
    expect(nav.result.current['billing-anomaly']).toBeUndefined();
    expect(nav.result.current['support-count']).toBe('9+');

    // 2) Retained critical: confirmed critical observation, then the next request hits the frontend deadline.
    apiMock.dashboardOperational.mockResolvedValue(criticalDto());
    await fetchOperationalDashboard(true);
    await assertParity('critical before deadline');
    apiMock.dashboardOperational.mockImplementation(() => new Promise(() => {}));
    await fetchOperationalDashboard(true);
    const afterDeadline = await assertParity('retained critical after deadline');
    expect(getOperationalDashboardSnapshot().fetchError).toBe(OPERATIONAL_REQUEST_DEADLINE_I18N_KEY);
    expect(dash.result.current.data?.lastKnownCritical).not.toBeNull();
    expect(dash.result.current.error).toBeNull();
    expect(afterDeadline.platformHealthy).toBe(false);
    expect(nav.result.current['platform-critical'] ?? nav.result.current['platform-unknown']).toBe(true);

    // 3) Recovery: verified healthy composition clears the failure in both consumers.
    apiMock.dashboardOperational.mockResolvedValue(healthyDto());
    await fetchOperationalDashboard(true);
    const recovered = await assertParity('recovery');
    expect(getOperationalDashboardSnapshot().fetchError).toBeNull();
    expect(dash.result.current.data?.overallStatus).toBe('healthy');
    expect(nav.result.current['support-count']).toBeUndefined();
    expect(nav.result.current['billing-anomaly']).toBeUndefined();
    expect(recovered.openSupportTickets).toBe(0);

    // 4) Auth boundary reset: both consumers drop principal-bound observations together.
    clearAuthSession(false);
    const reset = await assertParity('auth boundary reset');
    expect(dash.result.current.data).toBeNull();
    expect(reset.platformUnknown).toBe(true);
    expect(nav.result.current['platform-unknown']).toBe(true);
    expect(nav.result.current['platform-critical']).toBeUndefined();
    expect(nav.result.current['support-count']).toBeUndefined();

    dash.unmount();
    nav.unmount();
  });
});
