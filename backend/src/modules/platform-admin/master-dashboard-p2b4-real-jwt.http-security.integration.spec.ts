import { UserPlatformRole } from '@prisma/client';
import * as request from 'supertest';
import { MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT } from '../../synq/master-dashboard/p2b3-deadline-budget.config';
import { assertConsumerPayloadHasNoForbiddenSubstrings } from '../../synq/master-dashboard/p2b4-consumer-safe-error';
import {
  createMasterDashboardP2b4RealJwtHttpContext,
  issueP2b1AccessToken,
  P2B4_REAL_JWT_ROUTES,
} from './testing/master-dashboard-p2b4-real-jwt-http.harness';

const EVAL_AT = '2026-11-30T10:00:00.000Z';
const BUDGETS = MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT;
const CANARY =
  'postgresql://user:secret@127.0.0.1:5432/x Bearer sk_test_xxx ssh root@srv1374778.hstgr.cloud stack at Sensitive.java:99';

function canaryComposeSnapshot() {
  return {
    generatedAt: EVAL_AT,
    overallStatus: 'warning',
    readiness: { status: 'ok', checks: { postgres: { status: 'ok' } } },
    monitoring: { errorRatePercent: 5, unhealthyWorkers: 0, systemHealth: 'warning' },
    alerts: [
      {
        severity: 'critical',
        title: 'Poll failure: SNAPSHOT',
        summary: CANARY,
        affectedComponent: CANARY,
        firstSeen: EVAL_AT,
        lastSeen: EVAL_AT,
      },
    ],
    queues: [],
    queueMonitoring: { availability: 'observed', observedAt: EVAL_AT, scope: 'replica' },
    statusEvaluation: {
      aggregate: 'DEGRADED',
      overall: 'warning',
      coverage: 'COMPLETE',
      evaluatedAt: EVAL_AT,
    },
    integrations: { dimo: { total: 0, connected: 0, disconnected: 0, tokenHealth: { developer: { status: 'VALID' } } } },
    observability: {
      metricsConfigured: true,
      grafanaConfigured: true,
      grafanaUrl: 'http://127.0.0.1:3000',
      grafanaAccessHint: CANARY,
      prometheusConfigured: false,
      alertmanagerConfigured: false,
    },
  };
}

describe('P2B.4 — production PlatformAdminController real-JWT HTTP consumer security', () => {
  jest.setTimeout(90_000);
  const priorJwt = process.env.JWT_SECRET;

  const composePlatformHealthSnapshot = jest.fn();
  const billingAdmin = { getOverview: jest.fn() };
  const supportService = {
    getStats: jest.fn().mockResolvedValue({ totalOpen: 0, criticalOpen: 0 }),
    getNewest: jest.fn().mockResolvedValue([]),
  };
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
    activityLog: { findMany: jest.fn().mockResolvedValue([]) },
    organization: { count: jest.fn().mockResolvedValue(0), findMany: jest.fn().mockResolvedValue([]) },
    user: { count: jest.fn().mockResolvedValue(0) },
    prospect: { count: jest.fn().mockResolvedValue(0) },
    billingSubscription: { findMany: jest.fn().mockResolvedValue([]) },
    billingReconciliationDrift: { findMany: jest.fn().mockResolvedValue([]) },
  };
  const alertmanager = {
    getSummary: jest.fn().mockResolvedValue({
      generatedAt: EVAL_AT,
      available: true,
      firingCritical: 1,
      firingWarning: 0,
      pending: 0,
      silenced: 0,
      lastNotificationAt: null,
      source: 'alertmanager',
    }),
    getAlertGroups: jest.fn().mockResolvedValue([
      {
        alertname: 'CustomSensitiveAlert',
        severity: 'critical',
        component: 'postgres',
        count: 1,
        summary: CANARY,
        firstSeen: EVAL_AT,
        lastSeen: EVAL_AT,
        silenced: false,
        pending: false,
      },
    ]),
    getAlertmanagerUrl: jest.fn().mockReturnValue('http://127.0.0.1:9093'),
  };

  let ctx: Awaited<ReturnType<typeof createMasterDashboardP2b4RealJwtHttpContext>>;
  let masterToken: string;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-jwt-secret';
    ctx = await createMasterDashboardP2b4RealJwtHttpContext({
      budgets: BUDGETS,
      maxInFlightPerDependency: 1,
      composePlatformHealthSnapshot,
      billingAdminService: billingAdmin,
      supportService,
      resilienceStatusService: resilienceStatus,
      prismaDashboard,
      alertmanager,
    });
    masterToken = await issueP2b1AccessToken(ctx.harness, {
      id: 'p2b4-http-master',
      email: 'master@p2b4.test',
      platformRole: UserPlatformRole.MASTER_ADMIN,
    });
  });

  afterAll(async () => {
    await ctx?.app.close();
    if (priorJwt === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = priorJwt;
  });

  beforeEach(() => {
    composePlatformHealthSnapshot.mockResolvedValue(canaryComposeSnapshot());
    ctx.monitoringSummary.mockResolvedValue({
      errorRatePercent: 0,
      unhealthyWorkers: 0,
      delayedOrStuckJobs: 0,
      staleVehicles: 0,
      vehiclesPolledRecently: 1,
      recentFailures: [
        {
          jobType: `Bearer_sk_test_${CANARY}`,
          vehicleName: CANARY,
          vehicleId: CANARY,
          startedAt: EVAL_AT,
        },
      ],
    });
    billingAdmin.getOverview.mockResolvedValue({
      mrr: null,
      mrrIncomplete: true,
      activeSubscriptions: 0,
      trialingSubscriptions: 0,
      pastDueSubscriptions: 0,
      failedPayments: 0,
      reconciliationDrifts: 0,
      stripeSyncErrors: 0,
    });
  });

  const protectedGet = (path: string) =>
    request(ctx.app.getHttpServer()).get(path).set('Authorization', `Bearer ${masterToken}`);

  it('uses the actual production PlatformAdminService consumer methods', () => {
    expect(jest.isMockFunction(ctx.platformAdminService.getPlatformHealth)).toBe(false);
    expect(jest.isMockFunction(ctx.platformAdminService.getMonitoringAlerts)).toBe(false);
  });

  it.each([
    ['operational', P2B4_REAL_JWT_ROUTES.operational],
    ['platform-health', P2B4_REAL_JWT_ROUTES.platformHealth],
    ['ops-alerts', P2B4_REAL_JWT_ROUTES.opsAlerts],
    ['monitoring-alerts', P2B4_REAL_JWT_ROUTES.monitoringAlerts],
  ] as const)('JWT-SEC-%s denies without bearer (401)', async (_id, route) => {
    await request(ctx.app.getHttpServer()).get(route).expect(401);
  });

  it.each([
    ['operational', P2B4_REAL_JWT_ROUTES.operational],
    ['platform-health', P2B4_REAL_JWT_ROUTES.platformHealth],
    ['ops-alerts', P2B4_REAL_JWT_ROUTES.opsAlerts],
    ['monitoring-alerts', P2B4_REAL_JWT_ROUTES.monitoringAlerts],
  ] as const)('JWT-SEC-%s authorized response excludes canary material', async (_id, route) => {
    const res = await protectedGet(route).expect(200);
    const body = JSON.stringify(res.body);
    assertConsumerPayloadHasNoForbiddenSubstrings(body);
    expect(body).not.toContain('postgresql://');
    expect(body).not.toContain('sk_test');
    expect(body).not.toContain('srv1374778');
    expect(body).not.toContain('CustomSensitiveAlert');
    expect(body).not.toContain('Sensitive.java');
    if (route === P2B4_REAL_JWT_ROUTES.monitoringAlerts) {
      expect(res.body[0]?.incidentSourceKey).toMatch(/^poll-failure:fp:[a-f0-9]{8}$/);
      expect(res.body[0]?.title).toBe('Poll failure');
    }
  });

  it('JWT-SEC-operational denies tenant user (403)', async () => {
    const tenantToken = await issueP2b1AccessToken(ctx.harness, {
      id: 'p2b4-tenant',
      email: 'tenant@p2b4.test',
      platformRole: UserPlatformRole.USER,
    });
    await request(ctx.app.getHttpServer())
      .get(P2B4_REAL_JWT_ROUTES.operational)
      .set('Authorization', `Bearer ${tenantToken}`)
      .expect(403);
  });
});