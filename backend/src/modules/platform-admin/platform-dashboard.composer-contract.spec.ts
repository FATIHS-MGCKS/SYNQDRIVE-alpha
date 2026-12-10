import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT } from '../../synq/master-dashboard/p2b3-deadline-budget.config';
import {
  PlatformDashboardService,
  PlatformResilienceStatusService,
  PlatformConnectivitySummaryService,
} from './platform-dashboard.service';
import { PlatformAdminService } from './platform-admin.service';
import { BillingAdminService } from '../billing/billing-admin.service';
import { SupportService } from '../support/support.service';
import { PrismaService } from '../../shared/database/prisma.service';
import { MasterDashboardReadModelComposer } from './master-dashboard-read-model/master-dashboard-read-model.composer';

const EVAL_AT = '2026-11-30T10:00:00.000Z';

describe('PlatformDashboardService.getOperationalDashboard composer contract', () => {
  const platformAdmin = { getPlatformHealth: jest.fn(), composePlatformHealthSnapshot: jest.fn() };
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
    organization: { count: jest.fn().mockResolvedValue(2) },
    user: { count: jest.fn().mockResolvedValue(5) },
    prospect: { count: jest.fn().mockResolvedValue(0) },
    billingSubscription: { findMany: jest.fn().mockResolvedValue([]) },
    billingReconciliationDrift: { findMany: jest.fn().mockResolvedValue([]) },
    organization_findMany: jest.fn().mockResolvedValue([]),
  };
  Object.assign(prisma, {
    organization: {
      count: jest.fn().mockResolvedValue(2),
      findMany: jest.fn().mockResolvedValue([]),
    },
  });

  let service: PlatformDashboardService;

  beforeEach(async () => {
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
        {
          provide: MasterDashboardReadModelComposer,
          useValue: {
            composeEnvelope: jest.fn(),
            composeScaffoldEnvelope: jest.fn(),
          },
        },
      ],
    }).compile();
    service = module.get(PlatformDashboardService);
    service.onModuleInit();
    jest.clearAllMocks();
    billingAdmin.getOverview.mockResolvedValue({
      mrr: null,
      mrrIncomplete: true,
      mrrIncompleteReason: 'fixture',
      activeSubscriptions: 0,
      trialingSubscriptions: 0,
      pastDueSubscriptions: 0,
      failedPayments: 0,
      reconciliationDrifts: 0,
      stripeSyncErrors: 0,
    });
  });

  const composeSnapshotBase = {
    alerts: [] as unknown[],
    integrations: { dimo: { total: 0, connected: 0, disconnected: 0 } },
    observability: {
      metricsConfigured: true,
      grafanaConfigured: false,
      prometheusConfigured: false,
      alertmanagerConfigured: false,
    },
    queueMonitoring: { availability: 'unavailable', observedAt: EVAL_AT, scope: 'replica' },
  };

  it('DTO-CONTRACT-01 emits clientMustNotTreatGeneratedAtAsSourceObservation', async () => {
    platformAdmin.composePlatformHealthSnapshot.mockResolvedValue({
      ...composeSnapshotBase,
      queueMonitoring: { availability: 'unavailable', scope: 'replica' },
      generatedAt: EVAL_AT,
      overallStatus: 'unknown',
      readiness: { status: 'ok', checks: {} },
      monitoring: { systemHealth: 'healthy' },
      queues: [],
      statusEvaluation: {
        aggregate: 'UNKNOWN',
        overall: 'unknown',
        coverage: 'PARTIAL',
        evaluatedAt: EVAL_AT,
      },
    });
    const dto = await service.getOperationalDashboard();
    expect(dto.observations?.clientMustNotTreatGeneratedAtAsSourceObservation).toBe(true);
    expect(dto.observations?.queueObservedAt).toBeNull();
    expect(dto.statusEvaluation?.aggregate).toBe('UNKNOWN');
    expect(dto.platformHealth).not.toBeNull();
    expect(dto.moduleErrors).toEqual({});
  });

  it('DTO-CONTRACT-02 queue unavailable does not synthesize zero failed jobs', async () => {
    platformAdmin.composePlatformHealthSnapshot.mockResolvedValue({
      ...composeSnapshotBase,
      generatedAt: EVAL_AT,
      overallStatus: 'warning',
      readiness: { status: 'ok', checks: {} },
      monitoring: { systemHealth: 'healthy' },
      queues: [
        {
          queue: 'dimo.snapshot.poll',
          status: 'unavailable',
          failed: 0,
          waiting: 0,
          active: 0,
          delayed: 0,
          completed: 0,
          paused: 0,
          observation: 'unavailable',
        },
      ],
      statusEvaluation: {
        aggregate: 'DEGRADED',
        overall: 'warning',
        coverage: 'PARTIAL',
        evaluatedAt: EVAL_AT,
      },
    });
    const dto = await service.getOperationalDashboard();
    const q = dto.platformHealth?.queues?.[0];
    expect(q?.observation).toBe('unavailable');
    expect(dto.domainStatus.worker).not.toBe('ok');
  });

  it('DTO-CONTRACT-03 historical billing failures remain warning incidents only', async () => {
    platformAdmin.composePlatformHealthSnapshot.mockResolvedValue(null);
    billingAdmin.getOverview.mockResolvedValue({
      mrr: 1000,
      mrrIncomplete: false,
      activeSubscriptions: 3,
      failedPayments: 2,
      reconciliationDrifts: 0,
      stripeSyncErrors: 0,
    });
    const dto = await service.getOperationalDashboard();
    const billingIncidents = dto.incidents.filter((i) => i.affectedComponent === 'Billing');
    expect(billingIncidents.every((i) => i.severity === 'warning')).toBe(true);
    expect(billingIncidents.every((i) => i.onsetAuthoritative === false)).toBe(true);
  });
});