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
import type { MasterDashboardP2b3Budget } from '../../synq/master-dashboard/p2b3-deadline-budget.config';
import {
  __resetDashboardDependencyAdmissionForTests,
  getDashboardDependencyAdmission,
} from '../../synq/master-dashboard/p2b3-dependency-admission';

const EVAL_AT = '2026-11-30T10:00:00.000Z';

/** Default OD-P2B-04 proportions (5 : 8 : 12 : 15) scaled down for deterministic wall-time tests. */
const SCALED: MasterDashboardP2b3Budget = {
  DEPENDENCY_TIMEOUT_MS: 150,
  PLATFORM_HEALTH_TIMEOUT_MS: 240,
  DASHBOARD_COMPOSER_TIMEOUT_MS: 360,
  FRONTEND_REQUEST_TIMEOUT_MS: 450,
  OPERATIONAL_REFRESH_MS: 60_000,
};

function hang<T>(): Promise<T> {
  return new Promise(() => {});
}

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const healthyPlatform = {
  generatedAt: EVAL_AT,
  overallStatus: 'healthy',
  readiness: { status: 'ok', checks: {} },
  monitoring: { systemHealth: 'healthy', errorRatePercent: 1.5 },
  integrations: { dimo: { total: 7, connected: 6, disconnected: 1 } },
  queues: [],
  statusEvaluation: { aggregate: 'HEALTHY', overall: 'healthy', coverage: 'FULL', evaluatedAt: EVAL_AT },
};

const billingObservation = {
  mrr: 4321,
  mrrIncomplete: false,
  activeSubscriptions: 11,
  failedPayments: 0,
  pastDueSubscriptions: 0,
};

describe('Master Dashboard P2B.3 composer runtime boundaries (real composer + real connectivity summary)', () => {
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
  const prisma = {
    vehicle: { findMany: jest.fn() },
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
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        PlatformDashboardService,
        PlatformConnectivitySummaryService,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) =>
              key === 'masterDashboardP2b3' ? { budgets: SCALED, maxInFlightPerDependency: 1 } : undefined,
          },
        },
        { provide: PrismaService, useValue: prisma },
        { provide: PlatformAdminService, useValue: platformAdmin },
        { provide: BillingAdminService, useValue: billingAdmin },
        { provide: SupportService, useValue: supportService },
        { provide: PlatformResilienceStatusService, useValue: resilienceStatus },
        masterDashboardReadModelComposerMockProvider,
      ],
    }).compile();
    service = moduleRef.get(PlatformDashboardService);
    service.onModuleInit();
    __resetDashboardDependencyAdmissionForTests();

    platformAdmin.composePlatformHealthSnapshot.mockResolvedValue(healthyPlatform);
    billingAdmin.getOverview.mockResolvedValue(billingObservation);
    supportService.getStats.mockResolvedValue({ totalOpen: 3, criticalOpen: 0 });
    supportService.getNewest.mockResolvedValue([]);
    prisma.vehicle.findMany.mockResolvedValue([]);
    prisma.activityLog.findMany.mockResolvedValue([]);
    prisma.organization.count.mockResolvedValue(2);
    prisma.organization.findMany.mockResolvedValue([]);
    prisma.user.count.mockResolvedValue(5);
    prisma.prospect.count.mockResolvedValue(0);
    prisma.billingSubscription.findMany.mockResolvedValue([]);
    prisma.billingReconciliationDrift.findMany.mockResolvedValue([]);
  });

  it('TIME05 entire composer deadline bounds the response when every dependency hangs', async () => {
    platformAdmin.composePlatformHealthSnapshot.mockImplementation(() => hang());
    billingAdmin.getOverview.mockImplementation(() => hang());
    supportService.getStats.mockImplementation(() => hang());
    prisma.activityLog.findMany.mockImplementation(() => hang());
    prisma.organization.count.mockImplementation(() => hang());
    prisma.organization.findMany.mockImplementation(() => hang());
    prisma.vehicle.findMany.mockImplementation(() => hang());

    const started = performance.now();
    const dto = await service.getOperationalDashboard();
    const elapsed = performance.now() - started;

    expect(elapsed).toBeLessThan(SCALED.DASHBOARD_COMPOSER_TIMEOUT_MS + 120);
    expect(elapsed).toBeGreaterThanOrEqual(SCALED.DEPENDENCY_TIMEOUT_MS - 5);
    expect(dto.moduleErrors.platformHealth).toBe('timeout');
    expect(dto.moduleErrors.billing).toBe('timeout');
    expect(dto.moduleErrors.support).toBe('timeout');
    expect(dto.moduleErrors.connectivity).toBe('timeout');
    expect(dto.platformHealth).toBeNull();
    expect(dto.billing).toBeNull();
    expect(dto.statusEvaluation?.aggregate).not.toBe('HEALTHY');
  });

  it('composer partial-observation safety: final child consuming the remaining parent budget does not discard completed observations', async () => {
    platformAdmin.composePlatformHealthSnapshot.mockImplementation(() => hang());
    prisma.vehicle.findMany.mockImplementation(() => hang());

    const dto = await service.getOperationalDashboard();

    expect(dto.moduleErrors.platformHealth).toBe('timeout');
    expect(dto.moduleErrors.connectivity).toBe('timeout');
    expect(dto.moduleErrors.billing).toBeUndefined();
    expect(dto.moduleErrors.support).toBeUndefined();
    expect(dto.billing).toEqual(expect.objectContaining({ mrr: 4321, activeSubscriptions: 11 }));
    expect(dto.support).toEqual(expect.objectContaining({ openTickets: 3 }));
    expect(dto.businessContext).not.toBeNull();
  });

  it('TIME17 repeated timeout cycles do not accumulate unbounded work or timers', async () => {
    supportService.getStats.mockImplementation(() => hang());
    const setSpy = jest.spyOn(global, 'setTimeout');
    const clearSpy = jest.spyOn(global, 'clearTimeout');
    try {
      const markers: Array<string | undefined> = [];
      for (let cycle = 0; cycle < 5; cycle += 1) {
        const dto = await service.getOperationalDashboard();
        markers.push(dto.moduleErrors.support);
      }
      expect(markers).toEqual(['timeout', 'admission_unavailable', 'admission_unavailable', 'admission_unavailable', 'admission_unavailable']);
      expect(supportService.getStats).toHaveBeenCalledTimes(1);
      expect(getDashboardDependencyAdmission().getInFlight('support')).toBe(1);
      const cleared = new Set(clearSpy.mock.calls.map((c) => c[0]));
      const live = setSpy.mock.results
        .map((r) => r.value as NodeJS.Timeout)
        .filter((t) => !cleared.has(t) && t.hasRef?.() && !(t as { _destroyed?: boolean })._destroyed);
      expect(live).toEqual([]);
    } finally {
      setSpy.mockRestore();
      clearSpy.mockRestore();
    }
  });

  it('ADV01 never-settling non-cancellable dependency across repeated dashboard requests', async () => {
    supportService.getStats.mockImplementation(() => hang());
    for (let cycle = 0; cycle < 4; cycle += 1) {
      const started = performance.now();
      const dto = await service.getOperationalDashboard();
      const elapsed = performance.now() - started;
      expect(elapsed).toBeLessThan(SCALED.DASHBOARD_COMPOSER_TIMEOUT_MS + 60);
      expect(dto.moduleErrors.support).toBe(cycle === 0 ? 'timeout' : 'admission_unavailable');
      expect(dto.support).toBeNull();
      expect(dto.billing).toEqual(expect.objectContaining({ mrr: 4321 }));
      expect(dto.platformHealth).not.toBeNull();
      expect(dto.moduleErrors.billing).toBeUndefined();
      if (cycle > 0) expect(elapsed).toBeLessThan(SCALED.DEPENDENCY_TIMEOUT_MS);
    }
    expect(getDashboardDependencyAdmission().getInFlight('support')).toBe(1);
    expect(supportService.getStats).toHaveBeenCalledTimes(1);
  });

  it('TIME11 unavailable connectivity metrics are null, never fabricated zero, when platform health is unavailable', async () => {
    platformAdmin.composePlatformHealthSnapshot.mockImplementation(() => hang());

    const dto = await service.getOperationalDashboard();

    expect(dto.moduleErrors.platformHealth).toBe('timeout');
    expect(dto.connectivity).not.toBeNull();
    expect(dto.connectivity?.platform.dimoTotal).toBeNull();
    expect(dto.connectivity?.platform.dimoConnected).toBeNull();
    expect(dto.connectivity?.platform.dimoDisconnected).toBeNull();
    expect(dto.connectivity?.platform.pollErrorRatePercent).toBeNull();
    expect(dto.billing).toEqual(expect.objectContaining({ activeSubscriptions: 11 }));
  });

  it('TIME11 available connectivity metrics carry the real observed values', async () => {
    const dto = await service.getOperationalDashboard();
    expect(dto.connectivity?.platform.dimoTotal).toBe(7);
    expect(dto.connectivity?.platform.dimoConnected).toBe(6);
    expect(dto.connectivity?.platform.dimoDisconnected).toBe(1);
    expect(dto.connectivity?.platform.pollErrorRatePercent).toBe(1.5);
  });

  it('TIME23 timeouts add no dependency retries: invocation counts equal a fully successful composition', async () => {
    const countCalls = () => ({
      billing: billingAdmin.getOverview.mock.calls.length,
      supportStats: supportService.getStats.mock.calls.length,
      platformHealth: platformAdmin.composePlatformHealthSnapshot.mock.calls.length,
      vehicles: prisma.vehicle.findMany.mock.calls.length,
      activity: prisma.activityLog.findMany.mock.calls.length,
    });

    const healthy = await service.getOperationalDashboard();
    expect(healthy.moduleErrors).toEqual({});
    const baseline = countCalls();
    jest.clearAllMocks();

    billingAdmin.getOverview.mockImplementation(() => hang());
    supportService.getStats.mockImplementation(() => hang());
    platformAdmin.composePlatformHealthSnapshot.mockImplementation(() => hang());
    prisma.vehicle.findMany.mockImplementation(() => hang());
    __resetDashboardDependencyAdmissionForTests();

    const timedOut = await service.getOperationalDashboard();
    expect(timedOut.moduleErrors.billing).toBe('timeout');
    expect(timedOut.moduleErrors.support).toBe('timeout');
    expect(timedOut.moduleErrors.platformHealth).toBe('timeout');
    expect(countCalls()).toEqual(baseline);

    await new Promise((r) => setTimeout(r, SCALED.DASHBOARD_COMPOSER_TIMEOUT_MS));
    expect(countCalls()).toEqual(baseline);
  });

  it('ADV08 late rejection after caller timeout stays isolated, releases admission and is not surfaced', async () => {
    const late = deferred<typeof billingObservation>();
    billingAdmin.getOverview.mockImplementationOnce(() => late.promise);
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => unhandled.push(reason);
    process.on('unhandledRejection', onUnhandled);
    try {
      const first = await service.getOperationalDashboard();
      expect(first.moduleErrors.billing).toBe('timeout');
      expect(getDashboardDependencyAdmission().getInFlight('billing')).toBe(1);

      late.reject(new Error('late-billing-failure'));
      await new Promise((r) => setTimeout(r, 20));

      expect(unhandled).toEqual([]);
      expect(getDashboardDependencyAdmission().getInFlight('billing')).toBe(0);
      expect(first.moduleErrors.billing).toBe('timeout');
      expect(first.billing).toBeNull();

      const second = await service.getOperationalDashboard();
      expect(second.moduleErrors.billing).toBeUndefined();
      expect(second.billing).toEqual(expect.objectContaining({ mrr: 4321 }));
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
  });

  it('TIME15 late dependency success after timeout cannot modify the completed composer response', async () => {
    const late = deferred<typeof billingObservation>();
    billingAdmin.getOverview.mockImplementationOnce(() => late.promise);

    const first = await service.getOperationalDashboard();
    const frozen = JSON.parse(JSON.stringify(first));
    expect(first.moduleErrors.billing).toBe('timeout');

    late.resolve({ ...billingObservation, mrr: 999_999 });
    await new Promise((r) => setTimeout(r, 20));

    expect(first.billing).toBeNull();
    expect(first.moduleErrors.billing).toBe('timeout');
    expect(JSON.parse(JSON.stringify(first))).toEqual(frozen);
    expect(getDashboardDependencyAdmission().getInFlight('billing')).toBe(0);
  });

  it('ADV12 composer settlement leaves no pending caller timers and releases all admission slots after work completes', async () => {
    const lateBilling = deferred<typeof billingObservation>();
    const lateHealth = deferred<typeof healthyPlatform>();
    billingAdmin.getOverview.mockImplementationOnce(() => lateBilling.promise);
    platformAdmin.composePlatformHealthSnapshot.mockImplementationOnce(() => lateHealth.promise);

    const setSpy = jest.spyOn(global, 'setTimeout');
    const clearSpy = jest.spyOn(global, 'clearTimeout');
    try {
      const dto = await service.getOperationalDashboard();
      expect(dto.moduleErrors.billing).toBe('timeout');
      expect(dto.moduleErrors.platformHealth).toBe('timeout');

      const created = setSpy.mock.results.map((r) => r.value);
      const cleared = new Set(clearSpy.mock.calls.map((c) => c[0]));
      const pending = created.filter(
        (t) => !cleared.has(t) && (t as NodeJS.Timeout).hasRef?.() && !(t as { _destroyed?: boolean })._destroyed,
      );
      expect(pending).toEqual([]);

      expect(getDashboardDependencyAdmission().getInFlight('billing')).toBe(1);
      expect(getDashboardDependencyAdmission().getInFlight('platformHealth')).toBe(1);
      lateBilling.resolve(billingObservation);
      lateHealth.resolve(healthyPlatform);
      await new Promise((r) => setImmediate(r));
      for (const dep of ['billing', 'platformHealth', 'support', 'activity', 'businessContext', 'organizationsAttention', 'connectivity']) {
        expect(getDashboardDependencyAdmission().getInFlight(dep)).toBe(0);
      }
    } finally {
      setSpy.mockRestore();
      clearSpy.mockRestore();
    }
  });
});
