import { UserPlatformRole } from '@prisma/client';
import * as request from 'supertest';
import { MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT } from '../../../../synq/master-dashboard/p2b3-deadline-budget.config';
import {
  createMasterDashboardRealComposerJwtApp,
  issueP2b1AccessToken,
  P2B1_REAL_JWT_ROUTE,
  type RealComposerJwtHttpContext,
} from '../../testing/master-dashboard-p2b1-real-jwt-http.harness';
import { MASTER_DASHBOARD_P3_PERFORMANCE_BASELINE_V1 as baseline } from './master-dashboard-p3-performance-baseline.v1';
import {
  MASTER_DASHBOARD_P3_PERF_SAMPLE_COUNT,
  MASTER_DASHBOARD_P3_PERFORMANCE_BUDGETS,
  assertP95WithinBudget,
  assertSqlRoundTripsWithinBudget,
  computeP95Ms,
} from './master-dashboard-p3-performance-budgets';
import { countMockPrismaRoundTrips } from './master-dashboard-p3-prisma-query-counter';

const EVAL_AT = '2026-11-30T10:00:00.000Z';
const BUDGETS = MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT;
const PERF_BUDGET = MASTER_DASHBOARD_P3_PERFORMANCE_BUDGETS.operationalDashboardCompose;

const healthyPlatform = {
  generatedAt: EVAL_AT,
  overallStatus: 'healthy',
  readiness: { status: 'ok', checks: {} },
  monitoring: { systemHealth: 'healthy', errorRatePercent: 0.5 },
  integrations: { dimo: { total: 4, connected: 4, disconnected: 0 } },
  queues: [],
  statusEvaluation: { aggregate: 'HEALTHY', overall: 'healthy', coverage: 'FULL', evaluatedAt: EVAL_AT },
};

/**
 * P3-PERF-01 — `GET` operational dashboard compose: p95 wall time + SQL round-trip budget
 * (disposable CI fixtures + mocked externals; 50 sequential @ concurrency 1 per contract §9).
 */
describe('P3-PR5 — operational dashboard compose performance (P3-PERF-01)', () => {
  jest.setTimeout(120_000);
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
      maxInFlightPerDependency: 4,
      platformAdminService: platformAdmin,
      billingAdminService: billingAdmin,
      supportService,
      resilienceStatusService: resilienceStatus,
      prismaDashboard,
    });
    ctx.dashboard.onModuleInit();
    masterToken = await issueP2b1AccessToken(ctx.harness, {
      id: 'p3-perf-master',
      email: 'master@p3perf.test',
      platformRole: UserPlatformRole.MASTER_ADMIN,
    });
  });

  afterAll(async () => {
    await ctx?.app.close();
    if (priorJwt === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = priorJwt;
  });

  function seedFastMocks() {
    jest.clearAllMocks();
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
  }

  it('P3-PERF-01: p95 compose latency and SQL round-trips within §9 budgets', async () => {
    seedFastMocks();
    const samplesMs: number[] = [];
    const baselineP95 = baseline.budgets.operationalDashboardCompose.p95Ms;

    for (let i = 0; i < MASTER_DASHBOARD_P3_PERF_SAMPLE_COUNT; i += 1) {
      const started = performance.now();
      await request(ctx.app.getHttpServer())
        .get(P2B1_REAL_JWT_ROUTE)
        .set('Authorization', `Bearer ${masterToken}`)
        .expect(200);
      samplesMs.push(performance.now() - started);
    }

    const observedP95 = computeP95Ms(samplesMs);
    assertP95WithinBudget(observedP95, PERF_BUDGET, baselineP95);

    seedFastMocks();
    await request(ctx.app.getHttpServer())
      .get(P2B1_REAL_JWT_ROUTE)
      .set('Authorization', `Bearer ${masterToken}`)
      .expect(200);
    const sqlRoundTrips = countMockPrismaRoundTrips(
      prismaDashboard as Record<string, Record<string, { mock?: { calls: unknown[] } }>>,
    );
    assertSqlRoundTripsWithinBudget(sqlRoundTrips, PERF_BUDGET);
  });
});