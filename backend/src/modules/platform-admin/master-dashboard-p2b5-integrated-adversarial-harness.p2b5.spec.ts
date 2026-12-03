import { UserPlatformRole } from '@prisma/client';
import * as request from 'supertest';
import { MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT } from '../../synq/master-dashboard/p2b3-deadline-budget.config';
import {
  __resetDashboardDependencyAdmissionForTests,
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
  queues: [
    {
      queue: 'telemetry',
      status: 'critical',
      failed: 2,
      observation: 'observed',
    },
  ],
  queueMonitoring: { availability: 'observed', observedAt: EVAL_AT, scope: 'replica' },
  statusEvaluation: { aggregate: 'HEALTHY', overall: 'healthy', coverage: 'FULL', evaluatedAt: EVAL_AT },
};

describe('P2B.5 integrated adversarial — production HTTP harness (INT04, INT06)', () => {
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
      billingAdminService: billingAdmin as never,
      supportService: supportService as never,
      resilienceStatusService: resilienceStatus as never,
      prismaDashboard: prismaDashboard as never,
    });
    masterToken = await issueP2b1AccessToken(ctx.harness, {
      id: 'int-harness-master',
      email: 'master@int-harness.test',
      platformRole: UserPlatformRole.MASTER_ADMIN,
    });
  });

  afterAll(async () => {
    await ctx.app.close();
    process.env.JWT_SECRET = priorJwt;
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

  it('INT04 — dependency timeout preserves unrelated successful observations', async () => {
    platformAdmin.composePlatformHealthSnapshot.mockImplementation(() => new Promise(() => {}));
    const started = performance.now();
    const res = await get(masterToken).expect(200);
    const elapsed = performance.now() - started;
    expect(elapsed).toBeGreaterThanOrEqual(BUDGETS.PLATFORM_HEALTH_TIMEOUT_MS - 50);
    expect(elapsed).toBeLessThan(BUDGETS.DASHBOARD_COMPOSER_TIMEOUT_MS);
    expect(res.body.moduleErrors.platformHealth).toBe('timeout');
    expect(res.body.billing).toEqual(expect.objectContaining({ mrr: 2500, activeSubscriptions: 9 }));
    expect(res.body.support).toEqual(expect.objectContaining({ openTickets: 4 }));
    expect(res.body.connectivity.dimoLinkedVehicles).toBe(1);
    expect(res.body.connectivity.platform.dimoTotal).toBeNull();
  });

  it('INT06 — confirmed critical evidence survives unrelated dependency failure', async () => {
    billingAdmin.getOverview.mockResolvedValue({
      mrr: 2500,
      mrrIncomplete: false,
      activeSubscriptions: 9,
      failedPayments: 0,
      pastDueSubscriptions: 0,
      reconciliationDrifts: 2,
    });
    platformAdmin.composePlatformHealthSnapshot.mockImplementation(() => new Promise(() => {}));
    const res = await get(masterToken).expect(200);
    expect(res.body.moduleErrors.platformHealth).toBe('timeout');
    expect(res.body.billing).toEqual(expect.objectContaining({ mrr: 2500, reconciliationDrifts: 2 }));
    expect(res.body.incidents.some((i: { severity?: string }) => i.severity === 'critical')).toBe(true);
    expect(res.body.incidentSummary?.highestSeverity).toBe('critical');
    expect(res.body.incidents.some((i: { id?: string }) => i.id === 'incident:source:billing-reconciliation-drifts')).toBe(
      true,
    );
  });
});