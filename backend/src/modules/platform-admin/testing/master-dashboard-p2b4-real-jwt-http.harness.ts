import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { MasterDashboardP2b3Budget } from '../../../synq/master-dashboard/p2b3-deadline-budget.config';
import { BillingAdminService } from '@modules/billing/billing-admin.service';
import { SupportService } from '@modules/support/support.service';
import { PlatformAdminService } from '../platform-admin.service';
import {
  PlatformConnectivitySummaryService,
  PlatformDashboardService,
  PlatformResilienceStatusService,
} from '../platform-dashboard.service';
import { PlatformOpsAlertmanagerService } from '../platform-ops-alertmanager.service';
import { PlatformOpsDiS4Service } from '../platform-ops-di-s4.service';
import { PlatformOpsInfrastructureService } from '../platform-ops-infrastructure.service';
import { PlatformOpsService } from '../platform-ops.service';
import {
  compileRealJwtPlatformAdminApp,
  issueP2b1AccessToken,
  type P2b1RealJwtHttpContext,
} from './master-dashboard-p2b1-real-jwt-http.harness';
import { createRefreshTokenHarness, type RefreshTokenHarness } from '@modules/users/iam-security-regression.harness';

export const P2B4_REAL_JWT_ROUTES = {
  operational: '/api/v1/admin/dashboard/operational',
  platformHealth: '/api/v1/admin/platform-health',
  opsAlerts: '/api/v1/admin/ops/alerts',
  monitoringAlerts: '/api/v1/admin/monitoring/alerts',
} as const;

type MockMap = Record<string, unknown>;

export type P2b4RealJwtHttpContext = {
  app: INestApplication;
  harness: RefreshTokenHarness;
  dashboard: PlatformDashboardService;
  ops: PlatformOpsService;
  platformAdminService: PlatformAdminService;
  monitoringSummary: jest.Mock;
  persistenceWrites: Record<string, jest.Mock>;
  telemetryEmissions: Record<string, jest.Mock>;
};

export async function createMasterDashboardP2b4RealJwtHttpContext(deps: {
  budgets: MasterDashboardP2b3Budget;
  maxInFlightPerDependency: number;
  composePlatformHealthSnapshot: jest.Mock;
  billingAdminService: MockMap;
  supportService: MockMap;
  resilienceStatusService: MockMap;
  prismaDashboard: MockMap;
  alertmanager: MockMap;
}): Promise<P2b4RealJwtHttpContext> {
  const harness = createRefreshTokenHarness();

  const persistenceWrites = {
    create: jest.fn(),
    createMany: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
    upsert: jest.fn(),
    delete: jest.fn(),
    deleteMany: jest.fn(),
  };
  const telemetryEmissions = {
    recordStepUpDenied: jest.fn(),
    recordCrossTenantDenial: jest.fn(),
  };
  const monitoringSummary = jest.fn().mockResolvedValue({
    errorRatePercent: 0,
    unhealthyWorkers: 0,
    delayedOrStuckJobs: 0,
    staleVehicles: 0,
    vehiclesPolledRecently: 0,
    recentFailures: [],
  });

  const app = await compileRealJwtPlatformAdminApp({
    harness,
    platformAdminService: {},
    prismaExtras: {
      ...deps.prismaDashboard,
      activityLog: {
        ...((deps.prismaDashboard.activityLog as Record<string, unknown> | undefined) ?? {}),
        ...persistenceWrites,
      },
      organization: {
        ...((deps.prismaDashboard.organization as Record<string, unknown> | undefined) ?? {}),
        ...persistenceWrites,
      },
    },
    iamMetricsService: telemetryEmissions,
    extraProviders: [
      PlatformAdminService,
      PlatformDashboardService,
      PlatformConnectivitySummaryService,
      { provide: PlatformResilienceStatusService, useValue: deps.resilienceStatusService },
      { provide: BillingAdminService, useValue: deps.billingAdminService },
      { provide: SupportService, useValue: deps.supportService },
      {
        provide: ConfigService,
        useValue: {
          get: (key: string) =>
            key === 'masterDashboardP2b3'
              ? { budgets: deps.budgets, maxInFlightPerDependency: deps.maxInFlightPerDependency }
              : key === 'METRICS_BEARER_TOKEN'
                ? 'test-metrics-token'
                : undefined,
        },
      },
      PlatformOpsService,
      { provide: PlatformOpsAlertmanagerService, useValue: deps.alertmanager },
      {
        provide: PlatformOpsInfrastructureService,
        useValue: { getSummary: jest.fn().mockResolvedValue({ available: false }) },
      },
      { provide: PlatformOpsDiS4Service, useValue: { getStatus: jest.fn().mockResolvedValue({}) } },
    ],
    mockerOverrides: (token) => {
      if (token === PlatformDashboardService) return undefined;
      if (token === PlatformOpsService) return undefined;
      if (token === PlatformAdminService) return undefined;
      return undefined;
    },
  });

  const platformAdminService = app.get(PlatformAdminService);
  jest.spyOn(platformAdminService, 'composePlatformHealthSnapshot').mockImplementation(
    deps.composePlatformHealthSnapshot,
  );
  jest.spyOn(platformAdminService, 'getMonitoringSummary').mockImplementation(monitoringSummary);
  jest.spyOn(platformAdminService, 'getMonitoringWorkers').mockResolvedValue([]);

  const dashboard = app.get(PlatformDashboardService);
  dashboard.onModuleInit();

  return {
    app,
    harness,
    dashboard,
    ops: app.get(PlatformOpsService),
    platformAdminService,
    monitoringSummary,
    persistenceWrites,
    telemetryEmissions,
  };
}

export { issueP2b1AccessToken, type P2b1RealJwtHttpContext };