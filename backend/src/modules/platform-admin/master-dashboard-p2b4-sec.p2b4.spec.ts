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
import {
  assertConsumerPayloadHasNoForbiddenSubstrings,
} from '../../synq/master-dashboard/p2b4-consumer-safe-error';

const EVAL_AT = '2026-11-30T10:00:00.000Z';
const BUDGETS = MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT;

const CANARY =
  'postgresql://user:secret@127.0.0.1:5432/x ssh root@srv1374778.hstgr.cloud Bearer sk_test_xxx SELECT * FROM secret';

describe('Master Dashboard P2B.4 SEC — operational consumer payloads', () => {
  jest.setTimeout(30_000);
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
    activityLog: { findMany: jest.fn().mockResolvedValue([]) },
    organization: { count: jest.fn().mockResolvedValue(0), findMany: jest.fn().mockResolvedValue([]) },
    user: { count: jest.fn().mockResolvedValue(0) },
    prospect: { count: jest.fn().mockResolvedValue(0) },
    billingSubscription: { findMany: jest.fn().mockResolvedValue([]) },
    billingReconciliationDrift: { findMany: jest.fn().mockResolvedValue([]) },
  };

  let service: PlatformDashboardService;

  beforeEach(async () => {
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
    const rawPlatformHealth = {
      generatedAt: EVAL_AT,
      overallStatus: 'healthy',
      readiness: { status: 'ok', checks: {} },
      monitoring: { errorRatePercent: 0, unhealthyWorkers: 0, systemHealth: 'healthy' },
      alerts: [],
      queues: [],
      queueMonitoring: {
        availability: 'observed',
        observedAt: EVAL_AT,
        scope: 'replica',
      },
      statusEvaluation: {
        aggregate: 'HEALTHY',
        overall: 'healthy',
        coverage: 'COMPLETE',
        evaluatedAt: EVAL_AT,
      },
      integrations: { dimo: { total: 0, connected: 0, disconnected: 0, tokenHealth: { developer: { status: 'VALID' } } } },
      observability: {
        metricsConfigured: true,
        grafanaConfigured: true,
        prometheusConfigured: true,
        alertmanagerConfigured: false,
        grafanaUrl: 'http://127.0.0.1:3000',
        prometheusUrl: 'http://127.0.0.1:9090',
        grafanaAccessHint: CANARY,
      },
    };
    platformAdmin.composePlatformHealthSnapshot.mockResolvedValue(rawPlatformHealth);
    platformAdmin.getPlatformHealth.mockResolvedValue(rawPlatformHealth);
    billingAdmin.getOverview.mockResolvedValue({});
    supportService.getStats.mockResolvedValue({ totalOpen: 0, criticalOpen: 0 });
    supportService.getNewest.mockResolvedValue([]);
    connectivitySummary.getPlatformSummary.mockResolvedValue({
      generatedAt: EVAL_AT,
      dimoLinkedVehicles: 0,
      freshness: { live: 0, standby: 0, signal_delayed: 0, offline: 0, no_signal: 0 },
      platform: { dimoTotal: 0, dimoConnected: 0, dimoDisconnected: 0, pollErrorRatePercent: null, tokenHealthStatus: 'unknown' },
    });
  });

  it('SEC01–SEC07 SEC18 — serialized operational DTO excludes infra and raw errors', async () => {
    billingAdmin.getOverview.mockRejectedValueOnce(new Error(CANARY));
    const dto = await service.getOperationalDashboard();
    const serialized = JSON.stringify(dto);
    assertConsumerPayloadHasNoForbiddenSubstrings(serialized);
    expect(dto.moduleErrors.billing).toBe('dependency_unavailable');
    expect(dto.moduleErrorDetails?.billing?.code).toBe('dependency_unavailable');
    expect(dto.correlationId).toMatch(/^[a-f0-9]{16}$/);
    expect(serialized).not.toContain('grafanaUrl');
    expect(serialized).not.toContain('127.0.0.1');
  });

  it('FIX02 — malicious raw platform alerts do not reach incidents or HTTP JSON', async () => {
    platformAdmin.composePlatformHealthSnapshot.mockResolvedValueOnce({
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
        prometheusConfigured: false,
        alertmanagerConfigured: false,
      },
    });
    const dto = await service.getOperationalDashboard();
    const serialized = JSON.stringify(dto);
    assertConsumerPayloadHasNoForbiddenSubstrings(serialized);
    expect(serialized).not.toContain('postgresql://');
    const inc = dto.incidents.find((i) => i.id.startsWith('incident:alert:'));
    expect(inc).toBeDefined();
    expect(inc?.summary).not.toContain('postgresql');
    expect(inc?.impact).not.toContain('postgresql');
    expect(inc?.affectedComponent).toBe('Polling');
  });
});