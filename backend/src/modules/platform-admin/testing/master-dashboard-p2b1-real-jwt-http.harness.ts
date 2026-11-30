import { INestApplication } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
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
import { PlatformAdminController } from '../platform-admin.controller';
import { PlatformAdminService } from '../platform-admin.service';
import { PlatformDashboardService } from '../platform-dashboard.service';
import { PlatformOpsService } from '../platform-ops.service';

export const P2B1_REAL_JWT_ROUTE = '/api/v1/admin/dashboard/operational';

export type P2b1RealJwtHttpContext = {
  app: INestApplication;
  harness: RefreshTokenHarness;
  platformDashboardService: { getOperationalDashboard: jest.Mock };
};

export async function createMasterDashboardP2b1RealJwtApp(): Promise<P2b1RealJwtHttpContext> {
  const harness = createRefreshTokenHarness();
  const platformDashboardService = {
    getOperationalDashboard: jest.fn().mockResolvedValue({
      overallStatus: 'healthy',
      statusEvaluation: { aggregate: 'HEALTHY', overall: 'healthy' },
    }),
  };
  const platformAdminService = {
    getDashboardStats: jest.fn().mockResolvedValue({}),
    getPlatformHealth: jest.fn().mockResolvedValue({ status: 'ok' }),
  };
  const platformOpsService = {
    getOverview: jest.fn().mockResolvedValue({}),
  };
  const stepUpValidate = jest.fn().mockResolvedValue(true);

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
        useValue: { validateGrant: stepUpValidate },
      },
      {
        provide: PrismaService,
        useValue: {
          userMfaFactor: { findFirst: jest.fn().mockResolvedValue({ id: 'factor-1' }) },
        },
      },
      { provide: AuditService, useValue: { critical: jest.fn(), record: jest.fn() } },
      {
        provide: IamMetricsService,
        useValue: { recordStepUpDenied: jest.fn(), recordCrossTenantDenial: jest.fn() },
      },
      { provide: APP_GUARD, useExisting: AuthGuard },
    ],
  })
    .useMocker((token) => {
      if (token === PlatformAdminService) return platformAdminService;
      if (token === PlatformDashboardService) return platformDashboardService;
      if (token === PlatformOpsService) return platformOpsService;
      if (token === MasterAdminAuditService) return { recordMfaStepUp: jest.fn() };
      return {};
    })
    .compile();

  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api/v1');
  await app.init();

  return { app, harness, platformDashboardService };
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