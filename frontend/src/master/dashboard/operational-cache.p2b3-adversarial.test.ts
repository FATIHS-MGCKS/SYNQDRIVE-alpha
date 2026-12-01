// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setAuth, type AuthUser } from '../../lib/auth';
import { beginAuthenticatedSession, resetAuthRefreshCoordinatorForTests } from '../../lib/auth-session-refresh';
import {
  OPERATIONAL_REQUEST_DEADLINE_I18N_KEY,
  __getOperationalRequestGenerationForTests,
  __hasOperationalInflightForTests,
  __setOperationalRequestDeadlineForTests,
  __setOperationalDashboardForTests,
  fetchOperationalDashboard,
  getOperationalDashboardSnapshot,
  resetOperationalDashboardAuthBoundary,
} from './operational-cache';
import { readOperationalDashboardIdentity } from './operational-identity';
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
  id: 'adv-user',
  email: 'adv@example.com',
  name: 'Adv',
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

describe('operational-cache P2B.3 adversarial (ADV06–ADV12)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setAuth('adv-access', masterUser, 'adv-refresh');
    resetAuthRefreshCoordinatorForTests();
    beginAuthenticatedSession(masterUser);
    const identity = readOperationalDashboardIdentity();
    if (!identity) throw new Error('identity missing');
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

  it('ADV06 hanging authentication refresh cannot block dashboard caller beyond deadline', async () => {
    vi.useRealTimers();
    __setOperationalRequestDeadlineForTests(50);
    let releaseRefresh!: () => void;
    const refreshGate = new Promise<void>((r) => {
      releaseRefresh = r;
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.includes('/auth/refresh')) {
          await refreshGate;
          return new Response(
            JSON.stringify({
              accessToken: 'new-adv',
              refreshToken: 'adv-refresh',
              user: masterUser,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response('{}', { status: 404 });
      }),
    );
    apiMock.dashboardOperational.mockImplementation(() => new Promise(() => {}));
    const started = Date.now();
    await fetchOperationalDashboard(true);
    expect(Date.now() - started).toBeLessThan(5000);
    expect(getOperationalDashboardSnapshot().fetchError).toBe(OPERATIONAL_REQUEST_DEADLINE_I18N_KEY);
    releaseRefresh();
    vi.unstubAllGlobals();
    vi.useFakeTimers();
    __setOperationalRequestDeadlineForTests(null);
  });

  it('TIME20 identity transition during inflight fetch prevents stale observation commit', async () => {
    const other: AuthUser = { ...masterUser, id: 'adv-other', email: 'other@adv.test' };
    let resolveLate: (v: ReturnType<typeof dto>) => void = () => {};
    apiMock.dashboardOperational.mockImplementation(
      () =>
        new Promise<ReturnType<typeof dto>>((resolve) => {
          resolveLate = resolve;
        }),
    );
    const pending = fetchOperationalDashboard(true);
    await Promise.resolve();
    beginAuthenticatedSession(other);
    setAuth('other-token', other, 'other-refresh');
    resolveLate(dto('healthy'));
    const result = await pending;
    expect(result === null || result?.overallStatus === 'critical').toBe(true);
    expect(getOperationalDashboardSnapshot().data?.overallStatus).not.toBe('healthy');
  });

  it('ADV07 superseded request timer cannot mutate newer force-refresh state', async () => {
    let resolveSlow: (v: ReturnType<typeof dto>) => void = () => {};
    const slow = new Promise<ReturnType<typeof dto>>((r) => {
      resolveSlow = r;
    });
    apiMock.dashboardOperational.mockReturnValueOnce(slow).mockResolvedValueOnce(dto('healthy'));
    const first = fetchOperationalDashboard(true);
    const second = fetchOperationalDashboard(true);
    resolveSlow(dto('healthy'));
    await Promise.allSettled([first, second]);
    const snap = getOperationalDashboardSnapshot();
    expect(snap.data?.overallStatus).toBe('healthy');
    expect(snap.fetchError).not.toBe(OPERATIONAL_REQUEST_DEADLINE_I18N_KEY);
  });

  it('ADV09 auth boundary reset settles inflight without revision corruption', async () => {
    apiMock.dashboardOperational.mockImplementation(
      (opts?: { signal?: AbortSignal }) =>
        new Promise<ReturnType<typeof dto>>((_resolve, reject) => {
          const onAbort = () => reject(new DOMException('Aborted', 'AbortError'));
          opts?.signal?.addEventListener('abort', onAbort);
          if (opts?.signal?.aborted) onAbort();
        }),
    );
    const pending = fetchOperationalDashboard(true);
    await Promise.resolve();
    const revisionBefore = getOperationalDashboardSnapshot().revision;
    resetOperationalDashboardAuthBoundary();
    const result = await pending;
    expect(result).toBeNull();
    expect(getOperationalDashboardSnapshot().revision).toBeGreaterThanOrEqual(revisionBefore);
    expect(__hasOperationalInflightForTests()).toBe(false);
  });

  it('ADV10 concurrent force refresh requests both settle', async () => {
    apiMock.dashboardOperational.mockResolvedValue(dto('healthy'));
    const [a, b] = await Promise.all([fetchOperationalDashboard(true), fetchOperationalDashboard(true)]);
    expect([a?.overallStatus, b?.overallStatus]).toContain('healthy');
    expect(getOperationalDashboardSnapshot().data?.overallStatus).toBe('healthy');
    expect(__hasOperationalInflightForTests()).toBe(false);
  });

  it('ADV12 dispatch teardown clears inflight and deadline timer', async () => {
    apiMock.dashboardOperational.mockResolvedValue(dto('healthy'));
    await fetchOperationalDashboard(true);
    expect(__hasOperationalInflightForTests()).toBe(false);
    vi.advanceTimersByTime(10_000);
    expect(getOperationalDashboardSnapshot().data?.overallStatus).toBe('healthy');
  });
});