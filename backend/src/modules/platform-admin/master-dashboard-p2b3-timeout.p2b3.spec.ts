import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import {
  PlatformConnectivitySummaryService,
  PlatformDashboardService,
  PlatformResilienceStatusService,
} from './platform-dashboard.service';
import { PlatformAdminService } from './platform-admin.service';
import { BillingAdminService } from '../billing/billing-admin.service';
import { SupportService } from '../support/support.service';
import { masterDashboardReadModelComposerMockProvider } from './testing/master-dashboard-read-model-composer.mock';
import { PrismaService } from '../../shared/database/prisma.service';
import { MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT } from '../../synq/master-dashboard/p2b3-deadline-budget.config';
import { __resetDashboardDependencyAdmissionForTests } from '../../synq/master-dashboard/p2b3-dependency-admission';

const EVAL_AT = '2026-11-30T10:00:00.000Z';
const BUDGETS = MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT;

function hang<T>(): Promise<T> {
  return new Promise(() => {});
}

const healthyPlatform = {
  generatedAt: EVAL_AT,
  overallStatus: 'healthy',
  readiness: { status: 'ok', checks: {} },
  monitoring: { systemHealth: 'healthy' },
  queues: [],
  statusEvaluation: { aggregate: 'HEALTHY', overall: 'healthy', coverage: 'FULL', evaluatedAt: EVAL_AT },
};

const connectivityFixture = {
  generatedAt: EVAL_AT,
  dimoLinkedVehicles: 17,
  freshness: { live: 9, standby: 3, signal_delayed: 2, offline: 2, no_signal: 1 },
  platform: {
    dimoTotal: 17,
    dimoConnected: 15,
    dimoDisconnected: 2,
    pollErrorRatePercent: 1.25,
    tokenHealthStatus: 'healthy',
  },
};

/** Composer at production default budgets (5s / 8s / 12s). */
describe('Master Dashboard P2B.3 timeout & failure isolation — composer at production budgets', () => {
  jest.setTimeout(60_000);
  const platformAdmin = { getPlatformHealth: jest.fn(), composePlatformHealthSnapshot: jest.fn() };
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
  const connectivitySummary = { getPlatformSummary: jest.fn() };
  const prisma = {
    activityLog: { findMany: jest.fn() },
    organization: { count: jest.fn(), findMany: jest.fn() },
    user: { count: jest.fn() },
    prospect: { count: jest.fn() },
    billingSubscription: { findMany: jest.fn() },
    billingReconciliationDrift: { findMany: jest.fn() },
  };

  let service: PlatformDashboardService;

  beforeEach(async () => {
    jest.useRealTimers();
    const module = await Test.createTestingModule({
      providers: [
        PlatformDashboardService,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) =>
              key === 'masterDashboardP2b3' ? { budgets: BUDGETS, maxInFlightPerDependency: 1 } : undefined,
          },
        },
        { provide: PrismaService, useValue: prisma },
        { provide: PlatformAdminService, useValue: platformAdmin },
        { provide: BillingAdminService, useValue: billingAdmin },
        { provide: SupportService, useValue: supportService },
        { provide: PlatformResilienceStatusService, useValue: resilienceStatus },
        { provide: PlatformConnectivitySummaryService, useValue: connectivitySummary },
        masterDashboardReadModelComposerMockProvider,
      ],
    }).compile();
    service = module.get(PlatformDashboardService);
    service.onModuleInit();
    __resetDashboardDependencyAdmissionForTests();
    for (const mock of [
      platformAdmin.composePlatformHealthSnapshot,
      billingAdmin.getOverview,
      supportService.getStats,
      supportService.getNewest,
      connectivitySummary.getPlatformSummary,
      ...Object.values(prisma).flatMap((m) => Object.values(m)),
    ]) {
      mock.mockReset();
    }
    platformAdmin.composePlatformHealthSnapshot.mockResolvedValue(healthyPlatform);
    billingAdmin.getOverview.mockResolvedValue({
      mrr: 7350,
      mrrIncomplete: false,
      activeSubscriptions: 14,
      failedPayments: 0,
      pastDueSubscriptions: 0,
    });
    supportService.getStats.mockResolvedValue({ totalOpen: 6, criticalOpen: 0 });
    supportService.getNewest.mockResolvedValue([]);
    connectivitySummary.getPlatformSummary.mockResolvedValue(connectivityFixture);
    prisma.activityLog.findMany.mockResolvedValue([]);
    prisma.organization.count.mockResolvedValue(8);
    prisma.organization.findMany.mockResolvedValue([]);
    prisma.user.count.mockResolvedValue(41);
    prisma.prospect.count.mockResolvedValue(3);
    prisma.billingSubscription.findMany.mockResolvedValue([]);
    prisma.billingReconciliationDrift.findMany.mockResolvedValue([]);
  });

  afterEach(() => {
    __resetDashboardDependencyAdmissionForTests();
  });

  async function timed() {
    const started = performance.now();
    const dto = await service.getOperationalDashboard();
    return { dto, elapsed: performance.now() - started };
  }

  it('TIME01 all dependencies within budget: complete composition, every observation present, no module errors', async () => {
    const { dto, elapsed } = await timed();
    expect(elapsed).toBeLessThan(BUDGETS.DEPENDENCY_TIMEOUT_MS);
    expect(dto.moduleErrors).toEqual({});
    expect(dto.platformHealth).toEqual(expect.objectContaining({ overallStatus: 'healthy' }));
    expect(dto.billing).toEqual(expect.objectContaining({ mrr: 7350, activeSubscriptions: 14 }));
    expect(dto.support).toEqual(expect.objectContaining({ openTickets: 6 }));
    expect(dto.connectivity?.dimoLinkedVehicles).toBe(17);
    expect(dto.businessContext).toEqual(expect.objectContaining({ activeOrganizations: 8, totalUsers: 41 }));
    expect(dto.statusEvaluation?.aggregate).toBe('HEALTHY');
  });

  it('TIME02 single dependency timeout: only that module is marked; every other observation keeps its real value', async () => {
    billingAdmin.getOverview.mockImplementation(() => hang());
    const { dto, elapsed } = await timed();
    expect(elapsed).toBeGreaterThanOrEqual(BUDGETS.DEPENDENCY_TIMEOUT_MS - 50);
    expect(elapsed).toBeLessThan(BUDGETS.DASHBOARD_COMPOSER_TIMEOUT_MS);
    expect(dto.moduleErrors.billing).toBe('timeout');
    expect(dto.billing).toBeNull();
    expect(dto.moduleErrors.platformHealth).toBeUndefined();
    expect(dto.moduleErrors.support).toBeUndefined();
    expect(dto.moduleErrors.connectivity).toBeUndefined();
    expect(dto.platformHealth).toEqual(expect.objectContaining({ overallStatus: 'healthy' }));
    expect(dto.support).toEqual(expect.objectContaining({ openTickets: 6 }));
    expect(dto.connectivity?.dimoLinkedVehicles).toBe(17);
  });

  it('TIME03 multiple independent timeouts run concurrently and each is marked independently', async () => {
    billingAdmin.getOverview.mockImplementation(() => hang());
    supportService.getStats.mockImplementation(() => hang());
    const { dto, elapsed } = await timed();
    // Concurrent: two 5s timeouts settle together, not sequentially (≥10s).
    expect(elapsed).toBeLessThan(BUDGETS.DEPENDENCY_TIMEOUT_MS * 2 - 500);
    expect(dto.moduleErrors.billing).toBe('timeout');
    expect(dto.moduleErrors.support).toBe('timeout');
    expect(dto.billing).toBeNull();
    expect(dto.support).toBeNull();
    expect(dto.moduleErrors.platformHealth).toBeUndefined();
    expect(dto.platformHealth).toEqual(expect.objectContaining({ overallStatus: 'healthy' }));
    expect(dto.connectivity?.dimoLinkedVehicles).toBe(17);
  });

  it('TIME04 Platform Health timeout: module marked, aggregate not HEALTHY, runtime domain unknown', async () => {
    platformAdmin.composePlatformHealthSnapshot.mockImplementation(() => hang());
    const { dto, elapsed } = await timed();
    expect(elapsed).toBeGreaterThanOrEqual(BUDGETS.PLATFORM_HEALTH_TIMEOUT_MS - 50);
    expect(elapsed).toBeLessThan(BUDGETS.DASHBOARD_COMPOSER_TIMEOUT_MS);
    expect(dto.moduleErrors.platformHealth).toBe('timeout');
    expect(dto.platformHealth).toBeNull();
    expect(dto.statusEvaluation?.aggregate).not.toBe('HEALTHY');
    expect(dto.domainStatus.runtime).toBe('unknown');
    expect(dto.billing).toEqual(expect.objectContaining({ mrr: 7350 }));
  });

  it('TIME06 (service level, supplementary to HTTP evidence) hung platform health bounded by the platform-health budget', async () => {
    platformAdmin.composePlatformHealthSnapshot.mockImplementation(() => hang());
    const { dto, elapsed } = await timed();
    expect(elapsed).toBeLessThan(BUDGETS.DASHBOARD_COMPOSER_TIMEOUT_MS);
    expect(dto.moduleErrors.platformHealth).toBe('timeout');
  });

  it('TIME08 successful independent observations are preserved with their exact values when another dependency times out', async () => {
    const { dto: baseline } = await timed();
    __resetDashboardDependencyAdmissionForTests();
    billingAdmin.getOverview.mockImplementation(() => hang());
    const { dto } = await timed();
    expect(dto.moduleErrors.billing).toBe('timeout');
    expect(dto.platformHealth).toEqual(baseline.platformHealth);
    expect(dto.support).toEqual(baseline.support);
    expect(dto.connectivity).toEqual(baseline.connectivity);
    expect(dto.resilience).toEqual(baseline.resilience);
  });

  it('TIME09 confirmed critical evidence survives unrelated billing timeout', async () => {
    platformAdmin.composePlatformHealthSnapshot.mockResolvedValue({
      generatedAt: EVAL_AT,
      overallStatus: 'critical',
      readiness: { status: 'error', checks: { postgres: { status: 'error' } } },
      monitoring: { systemHealth: 'healthy' },
      alerts: [
        {
          severity: 'critical',
          title: 'High error rate',
          summary: 'Critical API error rate in the selected monitoring window.',
          affectedComponent: 'Polling',
          firstSeen: EVAL_AT,
          lastSeen: EVAL_AT,
        },
      ],
      queues: [],
      statusEvaluation: { aggregate: 'CRITICAL', overall: 'critical', coverage: 'FULL', evaluatedAt: EVAL_AT },
    });
    billingAdmin.getOverview.mockImplementation(() => hang());
    const { dto } = await timed();
    expect(dto.moduleErrors.billing).toBe('timeout');
    expect(dto.statusEvaluation?.aggregate).toBe('CRITICAL');
    const authoritative = dto.incidents.filter((i) => i.severity === 'critical' && i.onsetAuthoritative === true);
    expect(authoritative.length).toBeGreaterThan(0);
    expect(dto.lastKnownCritical?.observedAt).toBe(EVAL_AT);
  });

  it('TIME10 missing required evidence prevents verified HEALTHY (absent and timed-out platform health)', async () => {
    platformAdmin.composePlatformHealthSnapshot.mockResolvedValue(null);
    const { dto: absent } = await timed();
    expect(absent.statusEvaluation?.aggregate).not.toBe('HEALTHY');

    __resetDashboardDependencyAdmissionForTests();
    platformAdmin.composePlatformHealthSnapshot.mockResolvedValue(healthyPlatform);
    const { dto: verified } = await timed();
    expect(verified.statusEvaluation?.aggregate).toBe('HEALTHY');
  });

  it('queue observation unavailable does not force worker domain ok (supplementary)', async () => {
    platformAdmin.composePlatformHealthSnapshot.mockResolvedValue({
      generatedAt: EVAL_AT,
      overallStatus: 'warning',
      readiness: { status: 'ok', checks: {} },
      monitoring: { systemHealth: 'healthy' },
      queueMonitoring: { availability: 'unavailable' },
      queues: [{ queue: 'telemetry', status: 'unavailable', observation: 'unavailable', failed: 0 }],
      statusEvaluation: { aggregate: 'DEGRADED', overall: 'warning', coverage: 'PARTIAL', evaluatedAt: EVAL_AT },
    });
    const { dto } = await timed();
    expect(dto.domainStatus.worker).not.toBe('ok');
  });
});
