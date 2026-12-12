import { INestApplication } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { UserPlatformRole } from '@prisma/client';
import { AuditService } from '@modules/activity-log/audit.service';
import { IamMetricsService } from '@modules/iam-observability/iam-metrics.service';
import { MasterAdminAuditService } from '@modules/activity-log/master-admin-audit.service';
import { IamMfaStepUpService } from '@modules/iam-mfa/iam-mfa-step-up.service';
import { AuthGuard } from '@shared/auth/auth.guard';
import { MasterAdminMfaGuard } from '@shared/auth/master-admin-mfa.guard';
import { RolesGuard } from '@shared/auth/roles.guard';
import { UserAccessAuthorityService } from '@shared/auth/user-access-authority.service';
import { PrismaService } from '@shared/database/prisma.service';
import { createRefreshTokenHarness, type RefreshTokenHarness } from '@modules/users/iam-security-regression.harness';
import { BillingAdminService } from '@modules/billing/billing-admin.service';
import { SupportService } from '@modules/support/support.service';
import type { MasterDashboardP2b3Budget } from '../../../synq/master-dashboard/p2b3-deadline-budget.config';
import { PlatformAdminController } from '../platform-admin.controller';
import { PlatformAdminService } from '../platform-admin.service';
import {
  PlatformConnectivitySummaryService,
  PlatformDashboardService,
  PlatformResilienceStatusService,
} from '../platform-dashboard.service';
import { PlatformOpsService } from '../platform-ops.service';

export const P2B1_REAL_JWT_ROUTE = '/api/v1/admin/dashboard/operational';

export type P2b1RealJwtHttpContext = {
  app: INestApplication;
  harness: RefreshTokenHarness;
  platformDashboardService: {
    getOperationalDashboard: jest.Mock;
    previewMasterDashboardV2Envelope: jest.Mock;
  };
};

type MockMap = Record<string, unknown>;

export async function compileRealJwtPlatformAdminApp(input: {
  harness: RefreshTokenHarness;
  platformAdminService: MockMap;
  prismaExtras?: MockMap;
  iamMetricsService?: MockMap;
  extraProviders?: unknown[];
  mockerOverrides?: (token: unknown) => unknown | undefined;
}): Promise<INestApplication> {
  const { harness } = input;
  const moduleRef = await Test.createTestingModule({
    controllers: [PlatformAdminController],
    providers: [
      Reflector,
      AuthGuard,
      RolesGuard,
      MasterAdminMfaGuard,
      { provide: UserAccessAuthorityService, useValue: harness.accessAuthority },
      {
        provide: IamMfaStepUpService,
        useValue: { validateGrant: jest.fn().mockResolvedValue(true) },
      },
      {
        provide: PrismaService,
        useValue: {
          userMfaFactor: { findFirst: jest.fn().mockResolvedValue({ id: 'factor-1' }) },
          ...(input.prismaExtras ?? {}),
        },
      },
      { provide: AuditService, useValue: { critical: jest.fn(), record: jest.fn() } },
      {
        provide: IamMetricsService,
        useValue:
          input.iamMetricsService ??
          { recordStepUpDenied: jest.fn(), recordCrossTenantDenial: jest.fn() },
      },
      { provide: APP_GUARD, useExisting: AuthGuard },
      ...((input.extraProviders ?? []) as never[]),
    ],
  })
    .useMocker((token) => {
      const override = input.mockerOverrides?.(token);
      if (override !== undefined) return override;
      if (token === PlatformAdminService) return input.platformAdminService;
      if (token === PlatformOpsService) return { getOverview: jest.fn().mockResolvedValue({}) };
      if (token === MasterAdminAuditService) return { recordMfaStepUp: jest.fn() };
      return {};
    })
    .compile();

  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api/v1');
  await app.init();
  return app;
}

export async function createMasterDashboardP2b1RealJwtApp(): Promise<P2b1RealJwtHttpContext> {
  const harness = createRefreshTokenHarness();
  const platformDashboardService = {
    getOperationalDashboard: jest.fn().mockResolvedValue({
      overallStatus: 'healthy',
      statusEvaluation: { aggregate: 'HEALTHY', overall: 'healthy' },
    }),
    previewMasterDashboardV2Envelope: jest.fn(),
  };
  const platformAdminService = {
    getDashboardStats: jest.fn().mockResolvedValue({}),
    getPlatformHealth: jest.fn().mockResolvedValue({ status: 'ok' }),
  };

  const app = await compileRealJwtPlatformAdminApp({
    harness,
    platformAdminService,
    mockerOverrides: (token) => (token === PlatformDashboardService ? platformDashboardService : undefined),
  });

  return { app, harness, platformDashboardService };
}

export type RealComposerJwtHttpContext = {
  app: INestApplication;
  harness: RefreshTokenHarness;
  dashboard: PlatformDashboardService;
};

/**
 * Same canonical guard chain as P2B.1 (AuthGuard → RolesGuard → MasterAdminMfaGuard on the real
 * PlatformAdminController), but hosting the real PlatformDashboardService composer so P2B.3
 * deadline/admission behavior is exercised through the production route.
 */
export async function createMasterDashboardRealComposerJwtApp(deps: {
  budgets: MasterDashboardP2b3Budget;
  maxInFlightPerDependency: number;
  platformAdminService: MockMap;
  billingAdminService: MockMap;
  supportService: MockMap;
  resilienceStatusService: MockMap;
  prismaDashboard: MockMap;
}): Promise<RealComposerJwtHttpContext> {
  const harness = createRefreshTokenHarness();
  const app = await compileRealJwtPlatformAdminApp({
    harness,
    platformAdminService: deps.platformAdminService,
    prismaExtras: deps.prismaDashboard,
    extraProviders: [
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
              : undefined,
        },
      },
    ],
  });
  return { app, harness, dashboard: app.get(PlatformDashboardService) };
}

export async function issueP2b1AccessToken(
  harness: RefreshTokenHarness,
  user: {
    id: string;
    email: string;
    platformRole: UserPlatformRole | string;
    sessionVersion?: number;
    securityVersion?: number;
  },
): Promise<string> {
  harness.registerRefreshHarnessUser({
    id: user.id,
    email: user.email,
    platformRole: user.platformRole,
    sessionVersion: user.sessionVersion ?? 0,
    securityVersion: user.securityVersion ?? 0,
  });
  return (await harness.service.issueTokenPair(user, null)).accessToken;
}
