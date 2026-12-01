// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setAuth, type AuthUser } from '../../lib/auth';
import { beginAuthenticatedSession, resetAuthRefreshCoordinatorForTests } from '../../lib/auth-session-refresh';
import {
  OPERATIONAL_REQUEST_DEADLINE_I18N_KEY,
  __getInflightDispatchOutcomeForTests,
  __getLastFetchErrorForTests,
  __setOperationalRequestDeadlineForTests,
  __setOperationalDashboardForTests,
  fetchOperationalDashboard,
  getOperationalDashboardSnapshot,
  resetOperationalDashboardAuthBoundary,
} from './operational-cache';
import { buildOperationalDashboardIdentity, readOperationalDashboardIdentity } from './operational-identity';
import { __setFrontendMasterDashboardP2b3BudgetForTests } from './p2b3-frontend-budget';
import { MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT } from '../../../../shared/master-dashboard/p2b3-deadline-budget.config';

const apiMock = {
  dashboardOperational: vi.fn(),
};

vi.mock('../../lib/api', () => ({
  api: {
    admin: {
      dashboardOperational: apiMock.dashboardOperational,
    },
  },
}));

const masterUser: AuthUser = {
  id: 'p2b3-user',
  email: 'p2b3@example.com',
  name: 'P2B3',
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

describe('operational-cache P2B.3 frontend deadline (FIX04/FIX05)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setAuth('p2b3-access-token', masterUser, 'p2b3-refresh-token');
    resetAuthRefreshCoordinatorForTests();
    beginAuthenticatedSession(masterUser);
    const identity = readOperationalDashboardIdentity();
    if (!identity) {
      throw new Error('operational identity missing for P2B3 tests');
    }
    __setFrontendMasterDashboardP2b3BudgetForTests({
      ...MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT,
      FRONTEND_REQUEST_TIMEOUT_MS: 120,
    });
    __setOperationalRequestDeadlineForTests(null);
    __setOperationalDashboardForTests(dto('critical'), Date.now(), identity);
    apiMock.dashboardOperational.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
    __setOperationalRequestDeadlineForTests(null);
    __setFrontendMasterDashboardP2b3BudgetForTests(null);
    resetOperationalDashboardAuthBoundary();
  });

  it('supersession with an abort-honoring transport is not classified as deadline timeout (supplementary to TIME14)', async () => {
    let resolveSlow: (v: ReturnType<typeof dto>) => void = () => {};
    const slow = new Promise<ReturnType<typeof dto>>((r) => {
      resolveSlow = r;
    });
    apiMock.dashboardOperational.mockReturnValue(slow);
    const first = fetchOperationalDashboard(true);
    apiMock.dashboardOperational.mockResolvedValueOnce(dto('healthy'));
  const second = fetchOperationalDashboard(true);
    resolveSlow(dto('healthy'));
    await Promise.allSettled([first, second]);
    const snap = getOperationalDashboardSnapshot();
    expect(snap.fetchError).not.toBe(OPERATIONAL_REQUEST_DEADLINE_I18N_KEY);
  });

  it('TIME13 frontend timeout retains eligible last-known critical observation', async () => {
    apiMock.dashboardOperational.mockImplementation(
      (opts?: { signal?: AbortSignal }) =>
        new Promise((_res, rej) => {
          const onAbort = () => rej(new DOMException('Aborted', 'AbortError'));
          opts?.signal?.addEventListener('abort', onAbort);
          if (opts?.signal?.aborted) onAbort();
        }),
    );
    const pending = fetchOperationalDashboard(true);
    await Promise.resolve();
    await vi.advanceTimersByTimeAsync(150);
    const before = getOperationalDashboardSnapshot().data;
    const result = await pending;
    expect(__getLastFetchErrorForTests()).toBe(OPERATIONAL_REQUEST_DEADLINE_I18N_KEY);
    expect(result?.overallStatus).toBe('critical');
    const after = getOperationalDashboardSnapshot();
    expect(after.data?.overallStatus).toBe('critical');
    expect(after.data?.generatedAt).toBe(before?.generatedAt);
    expect(after.fetchError).toBe(OPERATIONAL_REQUEST_DEADLINE_I18N_KEY);
  });
});