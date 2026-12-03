import { UserPlatformRole } from '@prisma/client';
import * as request from 'supertest';
import { MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT } from '../../synq/master-dashboard/p2b3-deadline-budget.config';
import {
  __resetDashboardDependencyAdmissionForTests,
  getDashboardDependencyAdmission,
} from '../../synq/master-dashboard/p2b3-dependency-admission';
import {
  createMasterDashboardRealComposerJwtApp,
  issueP2b1AccessToken,
  P2B1_REAL_JWT_ROUTE,
  type RealComposerJwtHttpContext,
} from './testing/master-dashboard-p2b1-real-jwt-http.harness';

const EVAL_AT = '2026-11-30T10:00:00.000Z';
const BUDGETS = MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT;

const healthyPlatform = {
  generatedAt: EVAL_AT,
  overallStatus: 'healthy',
  readiness: { status: 'ok', checks: {} },
  monitoring: { systemHealth: 'healthy', errorRatePercent: 0.5 },
  integrations: { dimo: { total: 4, connected: 4, disconnected: 0 } },
  queues: [],
  statusEvaluation: { aggregate: 'HEALTHY', overall: 'healthy', coverage: 'FULL', evaluatedAt: EVAL_AT },
};

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

/**
 * TIME06 / ADV04 — production route `GET /api/v1/admin/dashboard/operational` on the real
 * PlatformAdminController behind the canonical AuthGuard → RolesGuard → MasterAdminMfaGuard chain
 * (P2B.1 real-JWT harness) with the real PlatformDashboardService composer and production budgets.
 */
describe('P2B.3 — production operational route through canonical real-JWT guards', () => {
  jest.setTimeout(90_000);
  const priorJwt = process.env.JWT_SECRET;

  const platformAdmin = {
    getPlatformHealth: jest.fn(),
    composePlatformHealthSnapshot: jest.fn(),
    getDashboardStats: jest.fn(),
  };
  const billingAdmin = { getOverview: jest.fn() };
  const supportService = { getStats: jest.fn(), getNewest: jest.fn() };
  const resilienceStatus = {
    getResilienceStatus: jest.fn().mockReturnValue({
      generatedAt: EVAL_AT,
      overall: 'unknown',
      postgres: { lastSuccessAt: null, status: 'unknown' },
      clickhouse: { lastSuccessAt: null, status: 'unknown' },
      offsite: { lastSyncAt: null, status: 'unknown' },
      restoreValidation: { lastRunAt: null, status: 'unknown' },
      source: 'none',
    }),
  };
  const prismaDashboard = {
    vehicle: { findMany: jest.fn() },
    activityLog: { findMany: jest.fn() },
    organization: { count: jest.fn(), findMany: jest.fn() },
    user: { count: jest.fn() },
    prospect: { count: jest.fn() },
    billingSubscription: { findMany: jest.fn() },
    billingReconciliationDrift: { findMany: jest.fn() },
  };

  let ctx: RealComposerJwtHttpContext;
  let masterToken: string;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-jwt-secret';
    ctx = await createMasterDashboardRealComposerJwtApp({
      budgets: BUDGETS,
      maxInFlightPerDependency: 1,
      platformAdminService: platformAdmin,
      billingAdminService: billingAdmin,
      supportService,
      resilienceStatusService: resilienceStatus,
      prismaDashboard,
    });
    ctx.dashboard.onModuleInit();
    masterToken = await issueP2b1AccessToken(ctx.harness, {
      id: 'p2b3-http-master',
      email: 'master@p2b3.test',
      platformRole: UserPlatformRole.MASTER_ADMIN,
    });
  });

  afterAll(async () => {
    await ctx?.app.close();
    if (priorJwt === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = priorJwt;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    __resetDashboardDependencyAdmissionForTests();
    platformAdmin.composePlatformHealthSnapshot.mockResolvedValue(healthyPlatform);
    billingAdmin.getOverview.mockResolvedValue({
      mrr: 2500,
      mrrIncomplete: false,
      activeSubscriptions: 9,
      failedPayments: 0,
      pastDueSubscriptions: 0,
    });
    supportService.getStats.mockResolvedValue({ totalOpen: 4, criticalOpen: 0 });
    supportService.getNewest.mockResolvedValue([]);
    prismaDashboard.vehicle.findMany.mockResolvedValue([
      { latestState: null, dimoVehicle: { lastSignal: null } },
      { latestState: null, dimoVehicle: { lastSignal: null } },
    ]);
    prismaDashboard.activityLog.findMany.mockResolvedValue([]);
    prismaDashboard.organization.count.mockResolvedValue(3);
    prismaDashboard.organization.findMany.mockResolvedValue([]);
    prismaDashboard.user.count.mockResolvedValue(12);
    prismaDashboard.prospect.count.mockResolvedValue(1);
    prismaDashboard.billingSubscription.findMany.mockResolvedValue([]);
    prismaDashboard.billingReconciliationDrift.findMany.mockResolvedValue([]);
  });

  function get(token?: string) {
    const req = request(ctx.app.getHttpServer()).get(P2B1_REAL_JWT_ROUTE);
    return token ? req.set('Authorization', `Bearer ${token}`) : req;
  }

  it('canonical auth boundary: missing bearer is denied (401) before the composer runs', async () => {
    await get().expect(401);
    expect(platformAdmin.composePlatformHealthSnapshot).not.toHaveBeenCalled();
    expect(billingAdmin.getOverview).not.toHaveBeenCalled();
  });

  it('TIME06 hung platform health cannot block the production HTTP response; independent observations are preserved', async () => {
    platformAdmin.composePlatformHealthSnapshot.mockImplementation(() => new Promise(() => {}));

    const started = performance.now();
    const res = await get(masterToken).expect(200);
    const elapsed = performance.now() - started;

    expect(elapsed).toBeGreaterThanOrEqual(BUDGETS.PLATFORM_HEALTH_TIMEOUT_MS - 50);
    expect(elapsed).toBeLessThan(BUDGETS.DASHBOARD_COMPOSER_TIMEOUT_MS);
    expect(res.body.moduleErrors.platformHealth).toBe('timeout');
    expect(res.body.platformHealth).toBeNull();
    expect(res.body.statusEvaluation?.aggregate).not.toBe('HEALTHY');

    expect(res.body.billing).toEqual(expect.objectContaining({ mrr: 2500, activeSubscriptions: 9 }));
    expect(res.body.support).toEqual(expect.objectContaining({ openTickets: 4 }));
    expect(res.body.businessContext).toEqual(
      expect.objectContaining({ activeOrganizations: 3, totalUsers: 12, totalProspects: 1, mrr: 2500 }),
    );
    expect(res.body.connectivity.dimoLinkedVehicles).toBe(2);
    expect(res.body.connectivity.platform.dimoTotal).toBeNull();
    expect(res.body.moduleErrors.billing).toBeUndefined();
    expect(res.body.moduleErrors.support).toBeUndefined();
    expect(res.body.moduleErrors.connectivity).toBeUndefined();
  });

  it('ADV04 concurrent authorized requests: saturated dependency fails fast while independent dependencies stay available; slot frees only after actual completion', async () => {
    const hungHealth = deferred<typeof healthyPlatform>();
    platformAdmin.composePlatformHealthSnapshot.mockImplementationOnce(() => hungHealth.promise);

    const first = get(masterToken).then((r) => r);
    await new Promise<void>((resolve, reject) => {
      const deadline = Date.now() + 5000;
      const poll = () => {
        if (
          platformAdmin.composePlatformHealthSnapshot.mock.calls.length === 1 &&
          getDashboardDependencyAdmission().getInFlight('billing') === 0 &&
          billingAdmin.getOverview.mock.calls.length >= 1
        ) {
          resolve();
          return;
        }
        if (Date.now() > deadline) reject(new Error('first request did not reach composer'));
        else setTimeout(poll, 5);
      };
      poll();
    });
    expect(getDashboardDependencyAdmission().getInFlight('platformHealth')).toBe(1);

    const secondStarted = performance.now();
    const second = await get(masterToken).expect(200);
    const secondElapsed = performance.now() - secondStarted;

    expect(secondElapsed).toBeLessThan(BUDGETS.DEPENDENCY_TIMEOUT_MS);
    expect(platformAdmin.composePlatformHealthSnapshot).toHaveBeenCalledTimes(1);
    expect(second.body.moduleErrors.platformHealth).toBe('admission_unavailable');
    expect(second.body.platformHealth).toBeNull();
    expect(second.body.billing).toEqual(expect.objectContaining({ mrr: 2500 }));
    expect(second.body.support).toEqual(expect.objectContaining({ openTickets: 4 }));
    expect(second.body.connectivity.dimoLinkedVehicles).toBe(2);
    expect(second.body.statusEvaluation?.aggregate).not.toBe('HEALTHY');

    const firstRes = await first;
    expect(firstRes.status).toBe(200);
    expect(firstRes.body.moduleErrors.platformHealth).toBe('timeout');
    expect(firstRes.body.billing).toEqual(expect.objectContaining({ mrr: 2500 }));
    expect(getDashboardDependencyAdmission().getInFlight('platformHealth')).toBe(1);

    const stillSaturated = await get(masterToken).expect(200);
    expect(stillSaturated.body.moduleErrors.platformHealth).toBe('admission_unavailable');

    hungHealth.resolve(healthyPlatform);
    await new Promise((r) => setImmediate(r));
    expect(getDashboardDependencyAdmission().getInFlight('platformHealth')).toBe(0);

    const recovered = await get(masterToken).expect(200);
    expect(recovered.body.moduleErrors).toEqual({});
    expect(recovered.body.platformHealth).toEqual(expect.objectContaining({ overallStatus: 'healthy' }));
    expect(recovered.body.connectivity.platform.dimoTotal).toBe(4);
  });
});
