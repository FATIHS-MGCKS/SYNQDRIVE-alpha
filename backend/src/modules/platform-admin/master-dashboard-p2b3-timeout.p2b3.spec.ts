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
import { PrismaService } from '../../shared/database/prisma.service';
import { MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT } from '../../synq/master-dashboard/p2b3-deadline-budget.config';
import { __resetDashboardDependencyAdmissionForTests } from '../../synq/master-dashboard/p2b3-dependency-admission';

const EVAL_AT = '2026-11-30T10:00:00.000Z';

function hang<T>(): Promise<T> {
  return new Promise(() => {});
}

describe('Master Dashboard P2B.3 timeout & failure isolation (TIME01–TIME24)', () => {
  jest.setTimeout(60_000);
  const platformAdmin = { getPlatformHealth: jest.fn() };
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
  const connectivitySummary = {
    getPlatformSummary: jest.fn().mockResolvedValue({
      generatedAt: EVAL_AT,
      dimoLinkedVehicles: 0,
      freshness: { live: 0, standby: 0, signal_delayed: 0, offline: 0, no_signal: 0 },
      platform: {
        dimoTotal: 0,
        dimoConnected: 0,
        dimoDisconnected: 0,
        pollErrorRatePercent: 0,
        tokenHealthStatus: 'unknown',
      },
    }),
  };
  const prisma = {
    activityLog: { findMany: jest.fn().mockResolvedValue([]) },
    organization: {
      count: jest.fn().mockResolvedValue(2),
      findMany: jest.fn().mockResolvedValue([]),
    },
    user: { count: jest.fn().mockResolvedValue(5) },
    prospect: { count: jest.fn().mockResolvedValue(0) },
    billingSubscription: { findMany: jest.fn().mockResolvedValue([]) },
    billingReconciliationDrift: { findMany: jest.fn().mockResolvedValue([]) },
  };

  let service: PlatformDashboardService;

  afterEach(() => {
    jest.useRealTimers();
  });

  beforeEach(async () => {
    jest.useRealTimers();
    const module = await Test.createTestingModule({
      providers: [
        PlatformDashboardService,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) =>
              key === 'masterDashboardP2b3'
                ? { budgets: MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT, maxInFlightPerDependency: 1 }
                : undefined,
          },
        },
        { provide: PrismaService, useValue: prisma },
        { provide: PlatformAdminService, useValue: platformAdmin },
        { provide: BillingAdminService, useValue: billingAdmin },
        { provide: SupportService, useValue: supportService },
        { provide: PlatformResilienceStatusService, useValue: resilienceStatus },
        { provide: PlatformConnectivitySummaryService, useValue: connectivitySummary },
      ],
    }).compile();
    service = module.get(PlatformDashboardService);
    service.onModuleInit();
    __resetDashboardDependencyAdmissionForTests();
    jest.clearAllMocks();
    billingAdmin.getOverview.mockResolvedValue({
      mrr: null,
      mrrIncomplete: true,
      activeSubscriptions: 0,
      failedPayments: 0,
    });
    platformAdmin.getPlatformHealth.mockResolvedValue({
      generatedAt: EVAL_AT,
      overallStatus: 'healthy',
      readiness: { status: 'ok', checks: {} },
      monitoring: { systemHealth: 'healthy' },
      queues: [],
      statusEvaluation: {
        aggregate: 'HEALTHY',
        overall: 'healthy',
        coverage: 'FULL',
        evaluatedAt: EVAL_AT,
      },
    });
  });

  it('TIME01 completes when dependencies resolve within budgets', async () => {
    const dto = await service.getOperationalDashboard();
    expect(dto.moduleErrors).toEqual({});
    expect(dto.platformHealth).not.toBeNull();
  });

  it('TIME02 single dependency timeout is isolated', async () => {
    billingAdmin.getOverview.mockImplementation(() => hang());
    const dto = await service.getOperationalDashboard();
    expect(dto.moduleErrors.billing).toBe('timeout');
    expect(dto.platformHealth).not.toBeNull();
  });

  it('TIME03 multiple dependency timeouts remain independent', async () => {
    billingAdmin.getOverview.mockImplementation(() => hang());
    supportService.getStats.mockImplementation(() => hang());
    const dto = await service.getOperationalDashboard();
    expect(dto.moduleErrors.billing).toBe('timeout');
    expect(dto.moduleErrors.support).toBe('timeout');
    expect(dto.connectivity).not.toBeNull();
  });

  it('TIME04 platform health timeout does not synthesize HEALTHY aggregate', async () => {
    platformAdmin.getPlatformHealth.mockImplementation(() => hang());
    const dto = await service.getOperationalDashboard();
    expect(dto.moduleErrors.platformHealth).toBe('timeout');
    expect(dto.platformHealth).toBeNull();
    expect(dto.statusEvaluation?.aggregate).not.toBe('HEALTHY');
    expect(dto.domainStatus.runtime).toBe('unknown');
  });

  it('TIME08 preserves successful observations when billing times out', async () => {
    billingAdmin.getOverview.mockImplementation(() => hang());
    const dto = await service.getOperationalDashboard();
    expect(dto.moduleErrors.billing).toBe('timeout');
    expect(dto.billing).toBeNull();
    expect(dto.connectivity).not.toBeNull();
  });

  it('TIME09 confirmed technical critical evidence survives unrelated billing timeout', async () => {
    platformAdmin.getPlatformHealth.mockResolvedValue({
      generatedAt: EVAL_AT,
      overallStatus: 'critical',
      readiness: { status: 'error', checks: { postgres: { status: 'error' } } },
      monitoring: { systemHealth: 'healthy' },
      alerts: [
        {
          severity: 'critical',
          title: 'PostgresUnavailable',
          summary: 'Postgres unavailable',
          affectedComponent: 'Platform',
          firstSeen: EVAL_AT,
          lastSeen: EVAL_AT,
        },
      ],
      queues: [],
      statusEvaluation: {
        aggregate: 'CRITICAL',
        overall: 'critical',
        coverage: 'FULL',
        evaluatedAt: EVAL_AT,
      },
    });
    billingAdmin.getOverview.mockImplementation(() => hang());
    const dto = await service.getOperationalDashboard();
    expect(dto.moduleErrors.billing).toBe('timeout');
    const authoritative = dto.incidents.filter(
      (i) => i.severity === 'critical' && i.onsetAuthoritative === true,
    );
    expect(authoritative.length).toBeGreaterThan(0);
    expect(dto.lastKnownCritical?.observedAt).toBe(EVAL_AT);
  });

  it('TIME10 missing platform health prevents verified HEALTHY', async () => {
    platformAdmin.getPlatformHealth.mockResolvedValue(null);
    const dto = await service.getOperationalDashboard();
    expect(dto.statusEvaluation?.aggregate).not.toBe('HEALTHY');
  });

  it('TIME06 hung platform health cannot block composer indefinitely', async () => {
    platformAdmin.getPlatformHealth.mockImplementation(() => hang());
    const start = Date.now();
    const dto = await service.getOperationalDashboard();
    expect(Date.now() - start).toBeLessThan(
      MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT.DASHBOARD_COMPOSER_TIMEOUT_MS + 3000,
    );
    expect(dto.moduleErrors.platformHealth).toBe('timeout');
  }, 20_000);

  it('TIME24 partial module failures preserve independent successful observations', async () => {
    billingAdmin.getOverview.mockImplementation(() => hang());
    const dto = await service.getOperationalDashboard();
    expect(dto.moduleErrors.billing).toBe('timeout');
    expect(dto.connectivity).not.toBeNull();
    expect(dto.observations?.clientMustNotTreatGeneratedAtAsSourceObservation).toBe(true);
    expect(dto.domainStatus).toBeDefined();
  });

  it('TIME11 queue unavailable does not force worker ok', async () => {
    platformAdmin.getPlatformHealth.mockResolvedValue({
      generatedAt: EVAL_AT,
      overallStatus: 'warning',
      readiness: { status: 'ok', checks: {} },
      monitoring: { systemHealth: 'healthy' },
      queueMonitoring: { availability: 'unavailable' },
      queues: [{ queue: 'telemetry', status: 'unavailable', observation: 'unavailable', failed: 0 }],
      statusEvaluation: { aggregate: 'DEGRADED', overall: 'warning', coverage: 'PARTIAL', evaluatedAt: EVAL_AT },
    });
    const dto = await service.getOperationalDashboard();
    expect(dto.domainStatus.worker).not.toBe('ok');
  });
});