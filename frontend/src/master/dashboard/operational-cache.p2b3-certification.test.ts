// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setAuth, type AuthUser } from '../../lib/auth';
import { beginAuthenticatedSession, resetAuthRefreshCoordinatorForTests } from '../../lib/auth-session-refresh';
import {
  OPERATIONAL_REQUEST_DEADLINE_I18N_KEY,
  __setOperationalRequestDeadlineForTests,
  __setOperationalDashboardForTests,
  fetchOperationalDashboard,
  getOperationalDashboardSnapshot,
  resetOperationalDashboardAuthBoundary,
} from './operational-cache';
import { buildOperationalDashboardIdentity, readOperationalDashboardIdentity } from './operational-identity';
import { __setFrontendMasterDashboardP2b3BudgetForTests } from './p2b3-frontend-budget';
import { MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT } from '../../../../shared/master-dashboard/p2b3-deadline-budget.config';
import { operationalToNavBadgeState } from './useMasterDashboardOperational';

const masterA: AuthUser = {
  id: 'cert-a',
  email: 'a@cert.test',
  name: 'A',
  platformRole: 'MASTER_ADMIN',
  membershipRole: 'MASTER_ADMIN',
  organizationId: null,
  permissions: null,
};

function dto(overall: 'healthy' | 'critical' = 'healthy') {
  return {
    overallStatus: overall,
    generatedAt: new Date().toISOString(),
    statusEvaluation: { aggregate: 'UNKNOWN', overall, evaluatedAt: new Date().toISOString() },
    domainStatus: {},
    incidents: [],
    moduleErrors: {},
  };
}

describe('operational-cache P2B.3 certification (TIME19, TIME21)', () => {
  beforeEach(() => {
    resetAuthRefreshCoordinatorForTests();
    __setFrontendMasterDashboardP2b3BudgetForTests({
      ...MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT,
      FRONTEND_REQUEST_TIMEOUT_MS: 80,
    });
    __setOperationalRequestDeadlineForTests(null);
  });

  afterEach(() => {
    vi.useRealTimers();
    __setOperationalRequestDeadlineForTests(null);
    __setFrontendMasterDashboardP2b3BudgetForTests(null);
    resetOperationalDashboardAuthBoundary();
    vi.unstubAllGlobals();
  });

  it('TIME19 hanging shared authentication refresh does not block dashboard caller past deadline', async () => {
    vi.useRealTimers();
    __setOperationalRequestDeadlineForTests(50);
    setAuth('expired', masterA, 'refresh-1');
    beginAuthenticatedSession(masterA);
    const identity = readOperationalDashboardIdentity();
    if (!identity) throw new Error('identity');
    __setOperationalDashboardForTests(dto('critical'), Date.now(), identity);

    let releaseRefresh!: () => void;
    const refreshGate = new Promise<void>((resolve) => {
      releaseRefresh = resolve;
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        const headers = init?.headers as Record<string, string> | undefined;
        const auth = headers?.Authorization ?? headers?.authorization ?? '';
        if (url.includes('/auth/refresh')) {
          await refreshGate;
          return new Response(
            JSON.stringify({ accessToken: 'new', refreshToken: 'refresh-1', user: masterA }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        if (url.includes('/admin/dashboard/operational')) {
          if (auth.includes('expired')) return new Response('{}', { status: 401 });
          return new Response(JSON.stringify(dto('healthy')), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return new Response('{}', { status: 404 });
      }),
    );

    const started = Date.now();
    await fetchOperationalDashboard(true);
    expect(Date.now() - started).toBeLessThan(5000);
    expect(getOperationalDashboardSnapshot().fetchError).toBe(OPERATIONAL_REQUEST_DEADLINE_I18N_KEY);
    releaseRefresh();
  });

  it('TIME21 dashboard and sidebar consumers share operational badge projection', async () => {
    const identity = buildOperationalDashboardIdentity(masterA);
    setAuth('token-a', masterA, 'refresh-a');
    beginAuthenticatedSession(masterA);
    const payload = dto('critical');
    __setOperationalDashboardForTests(payload, Date.now(), identity);
    const snapshot = getOperationalDashboardSnapshot();
    const primary = operationalToNavBadgeState(snapshot.data, snapshot.projection);
    const sidebar = operationalToNavBadgeState(snapshot.data, { ...snapshot.projection });
    expect(primary).toEqual(sidebar);
    expect(primary.platformCritical || primary.platformUnknown).toBeTruthy();
  });
});