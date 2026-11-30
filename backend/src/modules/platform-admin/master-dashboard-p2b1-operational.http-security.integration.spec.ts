import {
  CanActivate,
  ExecutionContext,
  INestApplication,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { MembershipRole, UserPlatformRole } from '@prisma/client';
import * as request from 'supertest';
import { AuditService } from '@modules/activity-log/audit.service';
import { IamMetricsService } from '@modules/iam-observability/iam-metrics.service';
import { MasterAdminAuditService } from '@modules/activity-log/master-admin-audit.service';
import { IamMfaStepUpService } from '@modules/iam-mfa/iam-mfa-step-up.service';
import { MasterAdminMfaGuard } from '@shared/auth/master-admin-mfa.guard';
import { RolesGuard } from '@shared/auth/roles.guard';
import { PrismaService } from '@shared/database/prisma.service';
import { buildMfaClaims, buildPasswordOnlyClaims } from '@shared/auth/auth-session-claims.types';
import { PlatformAdminController } from './platform-admin.controller';
import { PlatformAdminService } from './platform-admin.service';
import { PlatformDashboardService } from './platform-dashboard.service';
import { PlatformOpsService } from './platform-ops.service';

@Injectable()
class TestAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    if (!req.user) throw new UnauthorizedException('Missing authentication token');
    return true;
  }
}

function auth(user: Record<string, unknown> | null): [string, string] {
  return ['x-test-user', JSON.stringify(user)];
}

const ROUTES = {
  operational: '/api/v1/admin/dashboard/operational',
  dashboard: '/api/v1/admin/dashboard',
  platformHealth: '/api/v1/admin/platform-health',
  opsOverview: '/api/v1/admin/ops/overview',
} as const;

const operationalPayload = {
  overallStatus: 'healthy',
  statusEvaluation: { aggregate: 'HEALTHY', overall: 'healthy' },
};

/**
 * Fixture-harness certification (real RolesGuard + MasterAdminMfaGuard; TestAuthGuard + x-test-user).
 * Cryptographic JWT evidence: master-dashboard-p2b1-real-jwt.http-security.integration.spec.ts
 */
describe('P2B.1 — Master Dashboard operational HTTP authorization (AUTH01–AUTH16)', () => {
  let platformDashboardService: { getOperationalDashboard: jest.Mock };
  let platformAdminService: {
    getDashboardStats: jest.Mock;
    getPlatformHealth: jest.Mock;
  };
  let platformOpsService: { getOverview: jest.Mock };
  let stepUpValidate: jest.Mock;
  let prisma: { userMfaFactor: { findFirst: jest.Mock } };
  const originalEnv = process.env;

  const masterAdminFull = {
    id: 'ma-full',
    platformRole: UserPlatformRole.MASTER_ADMIN,
    organizationId: null,
    sessionClaims: buildMfaClaims(),
  };
  const masterAdminNoBilling = {
    id: 'ma-nobill',
    platformRole: UserPlatformRole.MASTER_ADMIN,
    organizationId: null,
    platformPermissions: [] as string[],
    sessionClaims: buildPasswordOnlyClaims(0),
  };
  const billingDelegate = {
    id: 'billing-delegate-1',
    platformRole: UserPlatformRole.USER,
    organizationId: 'org-a',
    platformPermissions: ['master-billing'],
  };
  const orgAdmin = {
    id: 'org-admin-1',
    platformRole: UserPlatformRole.USER,
    membershipRole: MembershipRole.ORG_ADMIN,
    organizationId: 'org-a',
  };
  const worker = {
    id: 'worker-1',
    platformRole: UserPlatformRole.USER,
    membershipRole: MembershipRole.WORKER,
    organizationId: 'org-a',
  };
  const driver = {
    id: 'driver-1',
    platformRole: UserPlatformRole.USER,
    membershipRole: MembershipRole.DRIVER,
    organizationId: 'org-a',
  };
  const customer = {
    id: 'customer-1',
    platformRole: UserPlatformRole.USER,
    organizationId: null,
    membershipRole: null,
  };
  const forgedMasterViaMembership = {
    id: 'forged-1',
    platformRole: UserPlatformRole.USER,
    membershipRole: 'MASTER_ADMIN' as unknown as MembershipRole,
    organizationId: 'org-b',
    platformPermissions: ['master-billing', 'admin'],
  };
  const crossOrgTenant = {
    id: 'tenant-other-org',
    platformRole: UserPlatformRole.USER,
    membershipRole: MembershipRole.ORG_ADMIN,
    organizationId: 'org-foreign',
  };

  beforeAll(() => {
    platformDashboardService = {
      getOperationalDashboard: jest.fn().mockResolvedValue(operationalPayload),
    };
    platformAdminService = {
      getDashboardStats: jest.fn().mockResolvedValue({ tenants: 0 }),
      getPlatformHealth: jest.fn().mockResolvedValue({ status: 'ok' }),
    };
    platformOpsService = {
      getOverview: jest.fn().mockResolvedValue({ incidents: [] }),
    };
    stepUpValidate = jest.fn().mockResolvedValue(true);
    prisma = {
      userMfaFactor: {
        findFirst: jest.fn().mockResolvedValue({ id: 'factor-1' }),
      },
    };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  async function buildApp(env: Record<string, string | undefined> = {}): Promise<INestApplication> {
    process.env = { ...originalEnv, ...env };
    platformDashboardService.getOperationalDashboard.mockClear();
    platformAdminService.getDashboardStats.mockClear();
    platformAdminService.getPlatformHealth.mockClear();
    platformOpsService.getOverview.mockClear();
    stepUpValidate.mockResolvedValue(true);

    const moduleRef = await Test.createTestingModule({
      controllers: [PlatformAdminController],
      providers: [
        Reflector,
        RolesGuard,
        MasterAdminMfaGuard,
        {
          provide: IamMfaStepUpService,
          useValue: { validateGrant: stepUpValidate },
        },
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: { critical: jest.fn(), record: jest.fn() } },
        {
          provide: IamMetricsService,
          useValue: { recordStepUpDenied: jest.fn(), recordCrossTenantDenial: jest.fn() },
        },
        { provide: APP_GUARD, useClass: TestAuthGuard },
      ],
    })
      .useMocker((token) => {
        if (token === PlatformAdminService) return platformAdminService;
        if (token === PlatformDashboardService) return platformDashboardService;
        if (token === PlatformOpsService) return platformOpsService;
        if (token === MasterAdminAuditService) {
          return { recordMfaStepUp: jest.fn() };
        }
        return {};
      })
      .compile();

    const nestApp = moduleRef.createNestApplication();
    nestApp.setGlobalPrefix('api/v1');
    nestApp.use(
      (req: { headers: Record<string, string>; user?: unknown }, _res: unknown, next: () => void) => {
        const header = req.headers['x-test-user'];
        if (header === 'null' || header === undefined) return next();
        if (header === 'invalid-json') {
          req.user = undefined;
          return next();
        }
        try {
          req.user = JSON.parse(header);
        } catch {
          req.user = undefined;
        }
        next();
      },
    );
    await nestApp.init();
    return nestApp;
  }

  async function expectDeniedOperational(
    app: INestApplication,
    user: Record<string, unknown> | null,
    expectedStatus: 401 | 403,
  ) {
    const agent = request(app.getHttpServer()).get(ROUTES.operational);
    if (user) agent.set(...auth(user));
    const res = await agent.expect(expectedStatus);
    expect(platformDashboardService.getOperationalDashboard).not.toHaveBeenCalled();
    return res;
  }

  it('AUTH01 — unauthenticated request denied (401)', async () => {
    const app = await buildApp();
    await expectDeniedOperational(app, null, 401);
    await app.close();
  });

  it('AUTH02 — invalid or expired identity denied (401)', async () => {
    const app = await buildApp();
    await request(app.getHttpServer())
      .get(ROUTES.operational)
      .set('x-test-user', 'invalid-json')
      .expect(401);
    expect(platformDashboardService.getOperationalDashboard).not.toHaveBeenCalled();
    await app.close();
  });

  it('AUTH03 — authorized MASTER_ADMIN permitted (200)', async () => {
    const app = await buildApp();
    await request(app.getHttpServer())
      .get(ROUTES.operational)
      .set(...auth(masterAdminFull))
      .expect(200)
      .expect(operationalPayload);
    expect(platformDashboardService.getOperationalDashboard).toHaveBeenCalledTimes(1);
    await app.close();
  });

  it('AUTH04 — MASTER_ADMIN without billing permission retains dashboard access (200)', async () => {
    const app = await buildApp();
    await request(app.getHttpServer())
      .get(ROUTES.operational)
      .set(...auth(masterAdminNoBilling))
      .expect(200);
    expect(platformDashboardService.getOperationalDashboard).toHaveBeenCalledTimes(1);
    await app.close();
  });

  it('AUTH05 — billing-only delegate denied global operational dashboard (403)', async () => {
    const app = await buildApp();
    await expectDeniedOperational(app, billingDelegate, 403);
    await app.close();
  });

  it('AUTH06 — organization administrator denied (403)', async () => {
    const app = await buildApp();
    await expectDeniedOperational(app, orgAdmin, 403);
    await app.close();
  });

  it('AUTH07 — dispatcher/worker denied (403)', async () => {
    const app = await buildApp();
    await expectDeniedOperational(app, worker, 403);
    await app.close();
  });

  it('AUTH08 — driver denied (403)', async () => {
    const app = await buildApp();
    await expectDeniedOperational(app, driver, 403);
    await app.close();
  });

  it('AUTH09 — customer identity denied (403)', async () => {
    const app = await buildApp();
    await expectDeniedOperational(app, customer, 403);
    await app.close();
  });

  it('AUTH10 — forged role or platform-permission claims rejected (403)', async () => {
    const app = await buildApp();
    await expectDeniedOperational(app, forgedMasterViaMembership, 403);
    await app.close();
  });

  it('AUTH11 — cross-organization tenant cannot bypass platform MASTER_ADMIN gate (403)', async () => {
    const app = await buildApp();
    await expectDeniedOperational(app, crossOrgTenant, 403);
    await app.close();
  });

  it('AUTH12 — permission downgrade after prior authorized fetch denies composer (403)', async () => {
    const app = await buildApp();
    await request(app.getHttpServer())
      .get(ROUTES.operational)
      .set(...auth(masterAdminFull))
      .expect(200);
    expect(platformDashboardService.getOperationalDashboard).toHaveBeenCalledTimes(1);
    platformDashboardService.getOperationalDashboard.mockClear();
    await expectDeniedOperational(app, orgAdmin, 403);
    await app.close();
  });

  it('AUTH13 — revoked/missing session context denied at auth gate (401)', async () => {
    const app = await buildApp();
    await request(app.getHttpServer())
      .get(ROUTES.operational)
      .set('Authorization', 'Bearer revoked-session-token')
      .expect(401);
    expect(platformDashboardService.getOperationalDashboard).not.toHaveBeenCalled();
    await app.close();
  });

  it('AUTH14 — GET operational unchanged under MFA flags (no step-up on read)', async () => {
    const app = await buildApp({
      IAM_MFA_MASTER_ADMIN_ENABLED: 'true',
      IAM_MFA_STEP_UP_ENFORCED: 'true',
      IAM_MFA_PRIVILEGED_ENROLLMENT_REQUIRED: 'true',
    });
    await request(app.getHttpServer())
      .get(ROUTES.operational)
      .set(...auth(masterAdminFull))
      .expect(200);
    expect(stepUpValidate).not.toHaveBeenCalled();
    expect(platformDashboardService.getOperationalDashboard).toHaveBeenCalledTimes(1);
    await app.close();
  });

  it('AUTH15 — direct HTTP API enforces same MASTER_ADMIN boundary as UI entry', async () => {
    const app = await buildApp();
    const deniedRoutes: Array<{ path: string; user: Record<string, unknown> }> = [
      { path: ROUTES.operational, user: billingDelegate },
      { path: ROUTES.dashboard, user: orgAdmin },
      { path: ROUTES.platformHealth, user: worker },
      { path: ROUTES.opsOverview, user: driver },
    ];
    for (const { path, user } of deniedRoutes) {
      await request(app.getHttpServer()).get(path).set(...auth(user)).expect(403);
    }
    await request(app.getHttpServer())
      .get(ROUTES.operational)
      .set(...auth(masterAdminFull))
      .expect(200);
    await app.close();
  });

  it('AUTH16 — unauthorized requests do not invoke dashboard composer', async () => {
    const app = await buildApp();
    const denied = [billingDelegate, orgAdmin, worker, driver, customer, forgedMasterViaMembership];
    for (const user of denied) {
      platformDashboardService.getOperationalDashboard.mockClear();
      await request(app.getHttpServer())
        .get(ROUTES.operational)
        .set(...auth(user))
        .expect(403);
      expect(platformDashboardService.getOperationalDashboard).not.toHaveBeenCalled();
    }
    await app.close();
  });
});