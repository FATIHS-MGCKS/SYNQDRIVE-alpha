// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setAuth, type AuthUser } from '../../lib/auth';
import { beginAuthenticatedSession, resetAuthRefreshCoordinatorForTests } from '../../lib/auth-session-refresh';
import {
  OPERATIONAL_REQUEST_DEADLINE_I18N_KEY,
  __getOperationalRequestGenerationForTests,
  __hasOperationalInflightForTests,
  __mayCommitOperationalDispatchForTests,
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

  it('ADV06 monotonic deadline blocks commit before timer callback runs', () => {
    const nowSpy = vi.spyOn(performance, 'now').mockReturnValue(2000);
    expect(
      __mayCommitOperationalDispatchForTests({
        outcome: 'active',
        callerSettled: false,
        deadlineAtMonotonicMs: 1120,
      }),
    ).toBe(false);
    nowSpy.mockRestore();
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

  it('ADV11 late success after deadline does not advance revision', async () => {
    let resolveLate: (v: ReturnType<typeof dto>) => void = () => {};
    apiMock.dashboardOperational.mockImplementation(
      (opts?: { signal?: AbortSignal }) =>
        new Promise<ReturnType<typeof dto>>((resolve, reject) => {
          resolveLate = resolve;
          const onAbort = () => reject(new DOMException('Aborted', 'AbortError'));
          opts?.signal?.addEventListener('abort', onAbort);
          if (opts?.signal?.aborted) onAbort();
        }),
    );
    const pending = fetchOperationalDashboard(true);
    await Promise.resolve();
    await vi.advanceTimersByTimeAsync(150);
    await pending;
    const before = getOperationalDashboardSnapshot();
    resolveLate(dto('healthy'));
    await vi.advanceTimersByTimeAsync(10);
    const after = getOperationalDashboardSnapshot();
    expect(after.revision).toBe(before.revision);
  });

  it('ADV12 dispatch teardown clears inflight and deadline timer', async () => {
    apiMock.dashboardOperational.mockResolvedValue(dto('healthy'));
    await fetchOperationalDashboard(true);
    expect(__hasOperationalInflightForTests()).toBe(false);
    vi.advanceTimersByTime(10_000);
    expect(getOperationalDashboardSnapshot().data?.overallStatus).toBe('healthy');
  });
});