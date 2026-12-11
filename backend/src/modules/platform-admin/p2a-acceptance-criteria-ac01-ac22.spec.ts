import 'reflect-metadata';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT } from '../../synq/master-dashboard/p2b3-deadline-budget.config';
import {
  buildDashboardIncidents,
  computeDomainStatus,
} from './platform-operational-status.projection';
import { PlatformDashboardService } from './platform-dashboard.service';
import { PlatformAdminService } from './platform-admin.service';
import { BillingAdminService } from '../billing/billing-admin.service';
import { SupportService } from '../support/support.service';
import {
  PlatformConnectivitySummaryService,
  PlatformResilienceStatusService,
} from './platform-dashboard.service';
import { PrismaService } from '@shared/database/prisma.service';
import { mapDimoDeveloperTokenStatus } from '../../synq/platform-operational-status/operational-status-contract';
import { evaluatePlatformOperationalStatus } from '../../synq/platform-operational-status/platform-operational-evaluation';
import { PlatformAdminController } from './platform-admin.controller';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { masterDashboardReadModelComposerMockProvider } from './testing/master-dashboard-read-model-composer.mock';

const EVAL_AT = '2026-11-30T12:00:00.000Z';

const resilienceUnknown = {
  generatedAt: EVAL_AT,
  overall: 'unknown' as const,
  postgres: { lastSuccessAt: null, status: 'unknown' as const },
  clickhouse: { lastSuccessAt: null, status: 'unknown' as const },
  offsite: { lastSyncAt: null, status: 'unknown' as const },
  restoreValidation: { lastRunAt: null, status: 'unknown' as const },
  source: 'none' as const,
};

describe('P2A acceptance criteria AC01–AC22 (producer-backed)', () => {
  it('AC01 missing queues cannot render healthy worker domain', () => {
    const { domainStatus } = computeDomainStatus({
      platformHealth: {
        readiness: { status: 'ok', checks: {} },
        queues: [],
        queueMonitoring: { availability: 'unknown' },
      } as never,
      billing: null,
      resilience: resilienceUnknown,
      supportOpenTickets: 0,
      moduleErrors: {},
    });
    expect(domainStatus.worker).not.toBe('ok');
  });

  it('AC04 unknown readiness is neutral runtime domain, not critical', () => {
    const { domainStatus } = computeDomainStatus({
      platformHealth: { readiness: { checks: {} }, queues: [] } as never,
      billing: null,
      resilience: resilienceUnknown,
      supportOpenTickets: 0,
      moduleErrors: {},
    });
    expect(domainStatus.runtime).toBe('unknown');
    expect(domainStatus.runtime).not.toBe('critical');
  });

  it('AC07 confirmed current failures remain visible from observed queues', () => {
    const incidents = buildDashboardIncidents({
      platformHealth: {
        queueMonitoring: { availability: 'observed' },
        queues: [
          {
            queue: 'telemetry',
            status: 'critical',
            failed: 3,
            observation: 'observed',
          },
        ],
      } as never,
      billing: null,
      resilience: resilienceUnknown,
      supportCriticalOpen: 0,
      evaluatedAt: EVAL_AT,
    });
    expect(incidents.some((i) => i.severity === 'critical' && i.affectedComponent === 'Workers')).toBe(
      true,
    );
  });

  it('AC09 incident timestamps use evaluator clock, not client fabrications', () => {
    const incidents = buildDashboardIncidents({
      platformHealth: null,
      billing: { failedPayments: 1 } as never,
      resilience: resilienceUnknown,
      supportCriticalOpen: 0,
      evaluatedAt: EVAL_AT,
    });
    expect(incidents[0]?.lastSeen).toBe(EVAL_AT);
    expect(incidents[0]?.firstSeen).toBe(EVAL_AT);
    expect(incidents[0]?.onsetAuthoritative).toBe(false);
  });

  it('AC10 connectivity summary marks DIMO-linked scope', async () => {
    const platformHealth = {
      integrations: {
        dimo: {
          total: 2,
          connected: 1,
          disconnected: 1,
          tokenHealth: { developer: { status: 'VALID' } },
        },
      },
      monitoring: { errorRatePercent: 0 },
    };
    const platformAdmin = { getPlatformHealth: jest.fn().mockResolvedValue(platformHealth) };
    const prisma = {
      vehicle: {
        findMany: jest.fn().mockResolvedValue([
          { dimoVehicle: { lastSignal: new Date().toISOString() }, latestState: null },
        ]),
      },
    };
    const summary = new PlatformConnectivitySummaryService(prisma as never, platformAdmin as never);
    const out = await summary.getPlatformSummary(platformHealth as never);
    expect(out.providerScope).toBe('DIMO_LINKED_ONLY');
    expect(out.dimoLinkedVehicles).toBe(1);
  });

  it('AC12 DIMO token maps canonical developer.status to connectivity tokenHealthStatus', () => {
    expect(mapDimoDeveloperTokenStatus('VALID')).toBe('valid');
    expect(mapDimoDeveloperTokenStatus('EXPIRED')).toBe('expired');
    expect(mapDimoDeveloperTokenStatus('ERROR')).toBe('error');
    expect(mapDimoDeveloperTokenStatus('NEVER_ACQUIRED')).toBe('never_acquired');
    expect(mapDimoDeveloperTokenStatus(undefined)).toBe('unknown');
  });

  it('AC13 historical payment failures yield warning incidents only', () => {
    const incidents = buildDashboardIncidents({
      platformHealth: null,
      billing: { failedPayments: 4, reconciliationDrifts: 0, stripeSyncErrors: 0 } as never,
      resilience: resilienceUnknown,
      supportCriticalOpen: 0,
      evaluatedAt: EVAL_AT,
    });
    const billing = incidents.filter((i) => i.affectedComponent === 'Billing');
    expect(billing.length).toBeGreaterThan(0);
    expect(billing.every((i) => i.severity === 'warning')).toBe(true);
    expect(billing.every((i) => i.onsetAuthoritative === false)).toBe(true);
  });

  it('AC17 empty applicable evidence cannot establish HEALTHY aggregate', () => {
    const r = evaluatePlatformOperationalStatus({ nowMs: Date.parse(EVAL_AT) });
    expect(r.aggregate).not.toBe('HEALTHY');
    expect(r.overall).not.toBe('healthy');
  });

  it('AC18 platform admin controller retains MFA + role guards', () => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, PlatformAdminController) as unknown[];
    expect(Array.isArray(guards)).toBe(true);
    expect(guards.length).toBeGreaterThanOrEqual(2);
    const handler = Object.getOwnPropertyDescriptor(PlatformAdminController.prototype, 'getDashboardOperational');
    expect(handler?.value).toEqual(expect.any(Function));
  });

  it('AC21 getOperationalDashboard emits stable consumer fields', async () => {
    const platformAdmin = {
      getPlatformHealth: jest.fn().mockResolvedValue({
        generatedAt: EVAL_AT,
        overallStatus: 'unknown',
        readiness: { status: 'ok', checks: {} },
        monitoring: {},
        queues: [],
        statusEvaluation: { aggregate: 'UNKNOWN', overall: 'unknown', coverage: 'PARTIAL', evaluatedAt: EVAL_AT },
      }),
    };
    const billingAdmin = { getOverview: jest.fn().mockResolvedValue({ mrr: null, mrrIncomplete: true }) };
    const supportService = {
      getStats: jest.fn().mockResolvedValue({ totalOpen: 0, criticalOpen: 0 }),
      getNewest: jest.fn().mockResolvedValue([]),
    };
    const resilienceStatus = { getResilienceStatus: jest.fn().mockReturnValue(resilienceUnknown) };
    const connectivitySummary = {
      getPlatformSummary: jest.fn().mockResolvedValue({
        generatedAt: EVAL_AT,
        dimoLinkedVehicles: 0,
        providerScope: 'DIMO_LINKED_ONLY',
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
      organization: { count: jest.fn().mockResolvedValue(0), findMany: jest.fn().mockResolvedValue([]) },
      user: { count: jest.fn().mockResolvedValue(0) },
      prospect: { count: jest.fn().mockResolvedValue(0) },
      billingSubscription: { findMany: jest.fn().mockResolvedValue([]) },
      billingReconciliationDrift: { findMany: jest.fn().mockResolvedValue([]) },
    };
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
        masterDashboardReadModelComposerMockProvider,
      ],
    }).compile();
    const service = module.get(PlatformDashboardService);
    service.onModuleInit();
    const dto = await service.getOperationalDashboard();
    expect(dto.generatedAt).toEqual(expect.any(String));
    expect(dto.domainStatus).toEqual(
      expect.objectContaining({
        runtime: expect.any(String),
        worker: expect.any(String),
        dimo: expect.any(String),
      }),
    );
    expect(dto.observations?.clientMustNotTreatGeneratedAtAsSourceObservation).toBe(true);
    expect(dto.statusEvaluation?.aggregate).toBeDefined();
    expect(Array.isArray(dto.incidents)).toBe(true);
  });

  it('AC22 composer path does not invoke vehicle lifecycle repositories', async () => {
    const dimoFindMany = jest.fn().mockResolvedValue([]);
    const vehicleMutations = jest.fn();
    const prisma = {
      activityLog: { findMany: jest.fn().mockResolvedValue([]) },
      organization: { count: jest.fn().mockResolvedValue(0), findMany: jest.fn().mockResolvedValue([]) },
      user: { count: jest.fn().mockResolvedValue(0) },
      prospect: { count: jest.fn().mockResolvedValue(0) },
      billingSubscription: { findMany: jest.fn().mockResolvedValue([]) },
      billingReconciliationDrift: { findMany: jest.fn().mockResolvedValue([]) },
      dimoVehicle: { findMany: dimoFindMany },
      vehicle: { create: vehicleMutations, update: vehicleMutations },
    };
    const platformAdmin = {
      getPlatformHealth: jest.fn().mockResolvedValue({
        generatedAt: EVAL_AT,
        overallStatus: 'unknown',
        readiness: { status: 'ok' },
        queues: [],
        statusEvaluation: { aggregate: 'UNKNOWN', overall: 'unknown', evaluatedAt: EVAL_AT },
      }),
    };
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
        { provide: BillingAdminService, useValue: { getOverview: jest.fn().mockResolvedValue({ mrrIncomplete: true }) } },
        { provide: SupportService, useValue: { getStats: jest.fn().mockResolvedValue({}), getNewest: jest.fn().mockResolvedValue([]) } },
        {
          provide: PlatformResilienceStatusService,
          useValue: { getResilienceStatus: jest.fn().mockReturnValue(resilienceUnknown) },
        },
        {
          provide: PlatformConnectivitySummaryService,
          useValue: {
            getPlatformSummary: jest.fn().mockResolvedValue({
              generatedAt: EVAL_AT,
              dimoLinkedVehicles: 0,
              providerScope: 'DIMO_LINKED_ONLY',
              freshness: { live: 0, standby: 0, signal_delayed: 0, offline: 0, no_signal: 0 },
              platform: { dimoTotal: 0, dimoConnected: 0, dimoDisconnected: 0, pollErrorRatePercent: 0, tokenHealthStatus: 'unknown' },
            }),
          },
        },
        masterDashboardReadModelComposerMockProvider,
      ],
    }).compile();
    const service = module.get(PlatformDashboardService);
    service.onModuleInit();
    await service.getOperationalDashboard();
    expect(vehicleMutations).not.toHaveBeenCalled();
  });
});