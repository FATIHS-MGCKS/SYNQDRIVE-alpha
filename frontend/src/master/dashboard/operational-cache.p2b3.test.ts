// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setAuth, type AuthUser } from '../../lib/auth';
import { beginAuthenticatedSession, resetAuthRefreshCoordinatorForTests } from '../../lib/auth-session-refresh';
import { MASTER_DASHBOARD_P2B3_BUDGET } from '../../../../shared/master-dashboard/p2b3-deadline-budget.config';
import {
  OPERATIONAL_REQUEST_DEADLINE_REASON,
  OPERATIONAL_REFRESH_MS,
  __setOperationalDashboardForTests,
  __setOperationalRequestDeadlineForTests,
  fetchOperationalDashboard,
  getOperationalDashboardSnapshot,
  resetOperationalDashboardAuthBoundary,
} from './operational-cache';
import { buildOperationalDashboardIdentity } from './operational-identity';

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

const identity = buildOperationalDashboardIdentity(masterUser);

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

describe('operational-cache P2B.3 frontend deadline', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setAuth(masterUser);
    resetAuthRefreshCoordinatorForTests();
    beginAuthenticatedSession(masterUser);
    resetOperationalDashboardAuthBoundary();
    __setOperationalDashboardForTests(dto('critical'), Date.now(), identity);
    apiMock.dashboardOperational.mockReset();
    __setOperationalRequestDeadlineForTests(80);
  });

  afterEach(() => {
    vi.useRealTimers();
    __setOperationalRequestDeadlineForTests(null);
    resetOperationalDashboardAuthBoundary();
  });

  it('TIME12/TIME22 uses approved 15s request deadline and 60s refresh', () => {
    expect(MASTER_DASHBOARD_P2B3_BUDGET.FRONTEND_REQUEST_TIMEOUT_MS).toBe(15_000);
    expect(OPERATIONAL_REFRESH_MS).toBe(60_000);
  });


  it('TIME14 supersession abort is not classified as timeout', async () => {
    apiMock.dashboardOperational.mockImplementation(
      (opts?: { signal?: AbortSignal }) =>
        new Promise((_res, _rej) => {
          opts?.signal?.addEventListener('abort', () => {
            _rej(new DOMException('Aborted', 'AbortError'));
          });
        }),
    );
    const first = fetchOperationalDashboard(true);
    const second = fetchOperationalDashboard(true);
    await Promise.allSettled([first, second]);
    const snap = getOperationalDashboardSnapshot();
    expect(snap.fetchError).not.toBe('operational_request_deadline_exceeded');
  });

  it('TIME13 retains eligible last-known critical on deadline', async () => {
    apiMock.dashboardOperational.mockImplementation(
      (opts?: { signal?: AbortSignal }) =>
        new Promise((_res, _rej) => {
          if (opts?.signal) {
            setTimeout(() => {
              try {
                opts.signal?.abort(OPERATIONAL_REQUEST_DEADLINE_REASON);
              } catch {
                /* ignore */
              }
            }, MASTER_DASHBOARD_P2B3_BUDGET.FRONTEND_REQUEST_TIMEOUT_MS);
          }
        }),
    );
    await fetchOperationalDashboard(true);
    await vi.advanceTimersByTimeAsync(MASTER_DASHBOARD_P2B3_BUDGET.FRONTEND_REQUEST_TIMEOUT_MS + 20);
    const snap = getOperationalDashboardSnapshot();
    expect(snap.data?.lastKnownCritical).not.toBeNull();
  });
});