import { INestApplication } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { MembershipRole, UserPlatformRole } from '@prisma/client';
import * as jwt from 'jsonwebtoken';
import * as request from 'supertest';
import { AuditService } from '@modules/activity-log/audit.service';
import { IamMetricsService } from '@modules/iam-observability/iam-metrics.service';
import { MasterAdminAuditService } from '@modules/activity-log/master-admin-audit.service';
import { IamMfaStepUpService } from '@modules/iam-mfa/iam-mfa-step-up.service';
import { AuthGuard } from '@shared/auth/auth.guard';
import { MasterAdminMfaGuard } from '@shared/auth/master-admin-mfa.guard';
import { MasterBillingDelegateMfaGuard } from '@shared/auth/master-billing-delegate-mfa.guard';
import { RolesGuard } from '@shared/auth/roles.guard';
import { PermissionsGuard } from '@shared/auth/permissions.guard';
import { UserAccessAuthorityService } from '@shared/auth/user-access-authority.service';
import { ACCESS_AUTHORITY_FAILURE_CODES } from '@shared/auth/user-access-authority.types';
import { PrismaService } from '@shared/database/prisma.service';
import { PLATFORM_PERMISSION_JWT_VALUES } from '@modules/users/platform-permissions/platform-permission.constants';
import { createRefreshTokenHarness, type RefreshTokenHarness } from '@modules/users/iam-security-regression.harness';
import { BillingController } from '@modules/billing/billing.controller';
import { BillingAdminService } from '@modules/billing/billing-admin.service';
import { BillingSubscriptionsOperationalService } from '@modules/billing/billing-subscriptions-operational.service';
import {
  createMasterDashboardP2b1RealJwtApp,
  issueP2b1AccessToken,
  P2B1_REAL_JWT_ROUTE,
} from './testing/master-dashboard-p2b1-real-jwt-http.harness';

const MASTER_ID = 'p2b1-jwt-master';
const DELEGATE_ID = 'p2b1-jwt-delegate';
const TENANT_ID = 'p2b1-jwt-tenant';

function pickAccessJwtClaims(decoded: jwt.JwtPayload): Record<string, unknown> {
  return {
    sub: decoded.sub,
    email: decoded.email,
    name: decoded.name,
    platformRole: decoded.platformRole,
    sessionVersion: decoded.sessionVersion ?? 0,
    securityVersion: decoded.securityVersion ?? 0,
    tokenFamily: decoded.tokenFamily,
    membershipRole: decoded.membershipRole ?? null,
    organizationId: decoded.organizationId ?? null,
    membershipId: decoded.membershipId ?? null,
    membershipVersion: decoded.membershipVersion ?? null,
  };
}

describe('P2B.1 — Master Dashboard operational real JWT HTTP security', () => {
  const priorJwt = process.env.JWT_SECRET;
  let ctx: Awaited<ReturnType<typeof createMasterDashboardP2b1RealJwtApp>>;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-jwt-secret';
    ctx = await createMasterDashboardP2b1RealJwtApp();
    ctx.harness.platformPermissions.resolveJwtPermissions.mockImplementation(async (userId: string) => {
      if (userId === DELEGATE_ID) {
        return [PLATFORM_PERMISSION_JWT_VALUES.MASTER_BILLING];
      }
      return [];
    });
    ctx.harness.platformPermissions.hasActiveMasterBillingGrant.mockImplementation(
      async (userId: string) => userId === DELEGATE_ID,
    );
  });

  afterAll(async () => {
    await ctx.app.close();
    if (priorJwt === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = priorJwt;
  });

  beforeEach(() => {
    ctx.platformDashboardService.getOperationalDashboard.mockClear();
  });

  it('JWT-R01 missing bearer token denied (401); composer not called', async () => {
    await request(ctx.app.getHttpServer()).get(P2B1_REAL_JWT_ROUTE).expect(401);
    expect(ctx.platformDashboardService.getOperationalDashboard).not.toHaveBeenCalled();
  });

  it('JWT-R02 invalid signature denied (401)', async () => {
    const token = jwt.sign(
      { sub: MASTER_ID, platformRole: UserPlatformRole.MASTER_ADMIN, sessionVersion: 0, securityVersion: 0, tokenFamily: 'wrong-family' },
      'wrong-secret',
      { expiresIn: '15m' },
    );
    await request(ctx.app.getHttpServer())
      .get(P2B1_REAL_JWT_ROUTE)
      .set('Authorization', `Bearer ${token}`)
      .expect(401);
    expect(ctx.platformDashboardService.getOperationalDashboard).not.toHaveBeenCalled();
  });

  it('JWT-R03 expired JWT denied (401)', async () => {
    const token = await issueP2b1AccessToken(ctx.harness, {
      id: MASTER_ID,
      email: 'master@p2b1.test',
      platformRole: UserPlatformRole.MASTER_ADMIN,
    });
    const decoded = jwt.decode(token) as jwt.JwtPayload;
    const expired = jwt.sign(
      pickAccessJwtClaims(decoded),
      process.env.JWT_SECRET!,
      { expiresIn: '-1s' },
    );
    await request(ctx.app.getHttpServer())
      .get(P2B1_REAL_JWT_ROUTE)
      .set('Authorization', `Bearer ${expired}`)
      .expect(401);
    expect(ctx.platformDashboardService.getOperationalDashboard).not.toHaveBeenCalled();
  });

  it('JWT-R04 manipulated platformRole claim does not elevate (403)', async () => {
    const token = await issueP2b1AccessToken(ctx.harness, {
      id: TENANT_ID,
      email: 'tenant@p2b1.test',
      platformRole: UserPlatformRole.USER,
    });
    const decoded = jwt.decode(token) as jwt.JwtPayload;
    const forged = jwt.sign(
      { ...pickAccessJwtClaims(decoded), platformRole: UserPlatformRole.MASTER_ADMIN },
      process.env.JWT_SECRET!,
      { expiresIn: '15m' },
    );
    await request(ctx.app.getHttpServer())
      .get(P2B1_REAL_JWT_ROUTE)
      .set('Authorization', `Bearer ${forged}`)
      .expect(403);
    expect(ctx.platformDashboardService.getOperationalDashboard).not.toHaveBeenCalled();
  });

  it('JWT-R05 manipulated platformPermissions claim does not bypass MASTER_ADMIN gate (403)', async () => {
    const token = await issueP2b1AccessToken(ctx.harness, {
      id: DELEGATE_ID,
      email: 'delegate@p2b1.test',
      platformRole: UserPlatformRole.USER,
    });
    const decoded = jwt.decode(token) as jwt.JwtPayload;
    const forged = jwt.sign(
      {
        ...pickAccessJwtClaims(decoded),
        platformPermissions: [PLATFORM_PERMISSION_JWT_VALUES.MASTER_BILLING, 'admin'],
      },
      process.env.JWT_SECRET!,
      { expiresIn: '15m' },
    );
    await request(ctx.app.getHttpServer())
      .get(P2B1_REAL_JWT_ROUTE)
      .set('Authorization', `Bearer ${forged}`)
      .expect(403);
    expect(ctx.platformDashboardService.getOperationalDashboard).not.toHaveBeenCalled();
  });

  it('JWT-R06 valid MASTER_ADMIN permitted (200)', async () => {
    const token = await issueP2b1AccessToken(ctx.harness, {
      id: MASTER_ID,
      email: 'master@p2b1.test',
      platformRole: UserPlatformRole.MASTER_ADMIN,
    });
    await request(ctx.app.getHttpServer())
      .get(P2B1_REAL_JWT_ROUTE)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(ctx.platformDashboardService.getOperationalDashboard).toHaveBeenCalledTimes(1);
  });

  it('JWT-R07 billing delegate denied (403)', async () => {
    const token = await issueP2b1AccessToken(ctx.harness, {
      id: DELEGATE_ID,
      email: 'delegate@p2b1.test',
      platformRole: UserPlatformRole.USER,
    });
    await request(ctx.app.getHttpServer())
      .get(P2B1_REAL_JWT_ROUTE)
      .set('Authorization', `Bearer ${token}`)
      .expect(403);
    expect(ctx.platformDashboardService.getOperationalDashboard).not.toHaveBeenCalled();
  });

  it('JWT-R08 tenant worker denied (403)', async () => {
    ctx.harness.prisma.organizationMembership.findFirst.mockResolvedValueOnce({
      id: 'mem-1',
      role: MembershipRole.WORKER,
      organizationId: 'org-1',
      status: 'ACTIVE',
      membershipVersion: 1,
      organization: { status: 'ACTIVE', companyName: 'Org' },
    });
    const token = await issueP2b1AccessToken(ctx.harness, {
      id: TENANT_ID,
      email: 'worker@p2b1.test',
      platformRole: UserPlatformRole.USER,
    });
    await request(ctx.app.getHttpServer())
      .get(P2B1_REAL_JWT_ROUTE)
      .set('Authorization', `Bearer ${token}`)
      .expect(403);
    expect(ctx.platformDashboardService.getOperationalDashboard).not.toHaveBeenCalled();
  });

  it('JWT-R09 same-principal platform downgrade enforces authority then RolesGuard (401 then 403)', async () => {
    const downId = 'p2b1-downgrade-ma';
    const initialToken = await issueP2b1AccessToken(ctx.harness, {
      id: downId,
      email: 'downgrade@p2b1.test',
      platformRole: UserPlatformRole.MASTER_ADMIN,
      sessionVersion: 0,
    });
    await request(ctx.app.getHttpServer())
      .get(P2B1_REAL_JWT_ROUTE)
      .set('Authorization', `Bearer ${initialToken}`)
      .expect(200);
    ctx.platformDashboardService.getOperationalDashboard.mockClear();

    ctx.harness.registerRefreshHarnessUser({
      id: downId,
      email: 'downgrade@p2b1.test',
      platformRole: UserPlatformRole.USER,
      sessionVersion: 1,
      securityVersion: 0,
    });

    await request(ctx.app.getHttpServer())
      .get(P2B1_REAL_JWT_ROUTE)
      .set('Authorization', `Bearer ${initialToken}`)
      .expect(401)
      .expect((res) => {
        const code = res.body?.code ?? res.body?.message?.code;
        expect(code).toBe(ACCESS_AUTHORITY_FAILURE_CODES.SESSION_VERSION_MISMATCH);
      });
    expect(ctx.platformDashboardService.getOperationalDashboard).not.toHaveBeenCalled();

    const downgradedToken = await issueP2b1AccessToken(ctx.harness, {
      id: downId,
      email: 'downgrade@p2b1.test',
      platformRole: UserPlatformRole.USER,
      sessionVersion: 1,
    });
    await request(ctx.app.getHttpServer())
      .get(P2B1_REAL_JWT_ROUTE)
      .set('Authorization', `Bearer ${downgradedToken}`)
      .expect(403);
    expect(ctx.platformDashboardService.getOperationalDashboard).not.toHaveBeenCalled();
  });

  it('JWT-R10 session revocation via refresh family denies before composer (401)', async () => {
    const userId = 'p2b1-revoked';
    const token = await issueP2b1AccessToken(ctx.harness, {
      id: userId,
      email: 'revoked@p2b1.test',
      platformRole: UserPlatformRole.MASTER_ADMIN,
    });
    const decoded = jwt.decode(token) as { tokenFamily?: string };
    expect(decoded.tokenFamily).toEqual(expect.any(String));
    expect(decoded.tokenFamily!.length).toBeGreaterThan(0);

    await request(ctx.app.getHttpServer())
      .get(P2B1_REAL_JWT_ROUTE)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(ctx.platformDashboardService.getOperationalDashboard).toHaveBeenCalledTimes(1);
    ctx.platformDashboardService.getOperationalDashboard.mockClear();

    ctx.harness.revokeHarnessRefreshFamily(userId, decoded.tokenFamily!);
    await request(ctx.app.getHttpServer())
      .get(P2B1_REAL_JWT_ROUTE)
      .set('Authorization', `Bearer ${token}`)
      .expect(401)
      .expect((res) => {
        const code = res.body?.code ?? res.body?.message?.code;
        expect(code).toBe(ACCESS_AUTHORITY_FAILURE_CODES.SESSION_REVOKED);
      });
    expect(ctx.platformDashboardService.getOperationalDashboard).not.toHaveBeenCalled();
  });
});

describe('P2B.1 — Billing read routes real JWT HTTP security', () => {
  const priorJwt = process.env.JWT_SECRET;
  let app: INestApplication;
  let harness: RefreshTokenHarness;
  let adminService: { getOverview: jest.Mock };
  let operationalSubscriptionsService: { getOverviewOperational: jest.Mock };

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-jwt-secret';
    harness = createRefreshTokenHarness();
    adminService = { getOverview: jest.fn().mockResolvedValue({ rows: [] }) };
    operationalSubscriptionsService = {
      getOverviewOperational: jest.fn().mockResolvedValue({ signals: [] }),
    };
    harness.platformPermissions.resolveJwtPermissions.mockImplementation(async (userId: string) => {
      if (userId === DELEGATE_ID) {
        return [PLATFORM_PERMISSION_JWT_VALUES.MASTER_BILLING];
      }
      return [];
    });

    const moduleRef = await Test.createTestingModule({
      controllers: [BillingController],
      providers: [
        Reflector,
        AuthGuard,
        RolesGuard,
        PermissionsGuard,
        MasterAdminMfaGuard,
        MasterBillingDelegateMfaGuard,
        { provide: UserAccessAuthorityService, useValue: harness.accessAuthority },
        {
          provide: IamMfaStepUpService,
          useValue: { validateGrant: jest.fn().mockResolvedValue(true) },
        },
        {
          provide: PrismaService,
          useValue: {
            userMfaFactor: { findFirst: jest.fn().mockResolvedValue({ id: 'factor-1' }) },
          },
        },
        { provide: APP_GUARD, useExisting: AuthGuard },
      ],
    })
      .useMocker((token) => {
        if (token === BillingAdminService) return adminService;
        if (token === BillingSubscriptionsOperationalService) return operationalSubscriptionsService;
        if (token === MasterAdminAuditService) return { recordMfaStepUp: jest.fn() };
        if (token === AuditService) return { record: jest.fn() };
        if (token === IamMetricsService) return { recordStepUpDenied: jest.fn() };
        return {};
      })
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    if (priorJwt === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = priorJwt;
  });

  beforeEach(() => {
    adminService.getOverview.mockClear();
    operationalSubscriptionsService.getOverviewOperational.mockClear();
  });

  async function bearer(platformRole: UserPlatformRole, id: string) {
    return issueP2b1AccessToken(harness, {
      id,
      email: `${id}@p2b1.test`,
      platformRole,
    });
  }

  it('billing delegate denied on GET admin/billing/overview (403)', async () => {
    const token = await bearer(UserPlatformRole.USER, DELEGATE_ID);
    await request(app.getHttpServer())
      .get('/api/v1/admin/billing/overview')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);
    expect(adminService.getOverview).not.toHaveBeenCalled();
  });

  it('MASTER_ADMIN permitted on GET admin/billing/overview (200)', async () => {
    const token = await bearer(UserPlatformRole.MASTER_ADMIN, MASTER_ID);
    await request(app.getHttpServer())
      .get('/api/v1/admin/billing/overview')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(adminService.getOverview).toHaveBeenCalledTimes(1);
  });

  it('billing delegate denied on GET admin/billing/overview/operational (403)', async () => {
    const token = await bearer(UserPlatformRole.USER, DELEGATE_ID);
    await request(app.getHttpServer())
      .get('/api/v1/admin/billing/overview/operational')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);
    expect(operationalSubscriptionsService.getOverviewOperational).not.toHaveBeenCalled();
  });

  it('MASTER_ADMIN permitted on GET admin/billing/overview/operational (200)', async () => {
    const token = await bearer(UserPlatformRole.MASTER_ADMIN, MASTER_ID);
    await request(app.getHttpServer())
      .get('/api/v1/admin/billing/overview/operational')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(operationalSubscriptionsService.getOverviewOperational).toHaveBeenCalledTimes(1);
  });
});