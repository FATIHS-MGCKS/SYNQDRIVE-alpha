/**
 * SUB-P2-PR-051 — PH-E-SEC billing HTTP security regression bundle.
 * CAT-03: no Stripe execution (mocked services only).
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { UserPlatformRole } from '@prisma/client';
import * as request from 'supertest';
import { RolesGuard } from '@shared/auth/roles.guard';
import { PermissionsGuard } from '@shared/auth/permissions.guard';
import { MasterBillingGuard } from '@shared/auth/master-billing.guard';
import { MasterAdminMfaGuard } from '@shared/auth/master-admin-mfa.guard';
import { MasterBillingDelegateMfaGuard } from '@shared/auth/master-billing-delegate-mfa.guard';
import { MASTER_BILLING_PLATFORM_PERMISSION } from '@shared/decorators/require-master-billing.decorator';
import { PrismaService } from '@shared/database/prisma.service';
import { IamMfaStepUpService } from '@modules/iam-mfa/iam-mfa-step-up.service';
import { STEP_UP_ACTION } from '@modules/iam-mfa/iam-mfa.policy';
import { PlatformPermissionService } from '@modules/users/platform-permissions/platform-permission.service';
import { BillingController } from './billing.controller';
import { BillingSummaryService } from './billing-summary.service';
import { TenantSubscriptionOverviewService } from './tenant-subscription-overview.service';
import { MasterSubscriptionController } from './master-subscription.controller';
import { BillingSubscriptionAdminService } from './billing-subscription-admin.service';
import { BillingService } from './billing.service';

type ManifestEntry = {
  pr: string;
  relativePath: string;
  category: 'iam' | 'discount' | 'free-license' | 'tenant' | 'master';
};

/** Canonical billing `*.http-security.spec.ts` anchors (do not duplicate harnesses). */
export const BILLING_HTTP_SECURITY_REGRESSION_MANIFEST: ManifestEntry[] = [
  {
    pr: 'SUB-P2-PR-015',
    relativePath: 'pricebook-p2-iam-mfa.http-security.spec.ts',
    category: 'iam',
  },
  {
    pr: 'SUB-P2-PR-015',
    relativePath: 'master-billing.real-jwt.http-security.spec.ts',
    category: 'iam',
  },
  {
    pr: 'SUB-P2-PR-015',
    relativePath: 'master-billing-delegate.mfa.http-security.spec.ts',
    category: 'iam',
  },
  {
    pr: 'SUB-P2-PR-015',
    relativePath: 'free-license/free-license.http-security.spec.ts',
    category: 'iam',
  },
  {
    pr: 'SUB-P2-PR-030',
    relativePath: 'billing-http-security.regression.spec.ts',
    category: 'discount',
  },
  {
    pr: 'SUB-P2-PR-040',
    relativePath: 'master-subscription.commercial-read-state.http-security.spec.ts',
    category: 'master',
  },
  {
    pr: 'SUB-P2-PR-022',
    relativePath: 'free-license/free-license.http-security.spec.ts',
    category: 'free-license',
  },
  {
    pr: 'SUB-P2-PR-033',
    relativePath: 'pricebook-p4-assignable.http-security.spec.ts',
    category: 'master',
  },
  {
    pr: 'SUB-P2-PR-041',
    relativePath: 'email/billing-email-delivery.mfa.http-security.spec.ts',
    category: 'iam',
  },
  {
    pr: 'SUB-P2-PR-047',
    relativePath: 'dashboard-kpi/billing-dashboard-kpi-read.http-security.spec.ts',
    category: 'master',
  },
];

const DELEGATE_ID = 'billing-delegate-1';
const ORG_A = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const ORG_B = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';

function createBillingAuthGuard() {
  return {
    canActivate: (ctx: { switchToHttp: () => { getRequest: () => Record<string, unknown> } }) => {
      const req = ctx.switchToHttp().getRequest() as {
        headers?: { authorization?: string };
        user?: Record<string, unknown>;
      };
      const auth = String(req.headers?.authorization ?? '');
      if (auth.startsWith('Bearer master-')) {
        req.user = { id: 'master-1', platformRole: UserPlatformRole.MASTER_ADMIN };
        return true;
      }
      if (auth.startsWith('Bearer billing-delegate-')) {
        req.user = {
          id: DELEGATE_ID,
          platformRole: UserPlatformRole.USER,
          platformPermissions: [MASTER_BILLING_PLATFORM_PERMISSION],
        };
        return true;
      }
      if (auth.startsWith('Bearer org-admin-')) {
        req.user = {
          id: 'org-admin-1',
          platformRole: UserPlatformRole.USER,
          membershipRole: 'ORG_ADMIN',
          organizationId: ORG_A,
          platformPermissions: [],
        };
        return true;
      }
      return false;
    },
  };
}

function createTenantAuthGuard() {
  return {
    canActivate: (ctx: { switchToHttp: () => { getRequest: () => Record<string, unknown> } }) => {
      const req = ctx.switchToHttp().getRequest() as {
        headers?: { 'x-test-user'?: string };
        user?: Record<string, unknown>;
      };
      const raw = req.headers?.['x-test-user'];
      if (!raw) return false;
      try {
        req.user = JSON.parse(raw) as Record<string, unknown>;
        return true;
      } catch {
        return false;
      }
    },
  };
}

function tenantUserHeader(organizationId: string): [string, string] {
  return [
    'x-test-user',
    JSON.stringify({
      id: 'tenant-user-1',
      platformRole: UserPlatformRole.USER,
      organizationId,
    }),
  ];
}

describe('SUB-P2-PR-051 — billing HTTP security regression manifest', () => {
  it.each(BILLING_HTTP_SECURITY_REGRESSION_MANIFEST)(
    'anchors $relativePath ($pr / $category)',
    ({ relativePath }) => {
      const abs = path.join(__dirname, relativePath);
      expect(fs.existsSync(abs)).toBe(true);
      expect(require.resolve(`./${relativePath}`)).toBeTruthy();
    },
  );

  it('requires production FreeLicenseController HTTP suite (OPD-02 / SUB-P2-PR-022)', () => {
    const specPath = path.join(__dirname, 'free-license/free-license.http-security.spec.ts');
    expect(fs.existsSync(specPath)).toBe(true);
    const source = fs.readFileSync(specPath, 'utf8');
    expect(source).toContain('FreeLicenseController');
    expect(source).not.toMatch(/FreeLicenseHttpProbeController/);
  });
});

describe('SUB-P2-PR-051 — commercial discount mutations (HTTP / SUB-P2-PR-030)', () => {
  const subscriptionAdmin = {
    addDiscount: jest.fn().mockResolvedValue({ discountId: 'disc-1' }),
    updateDiscount: jest.fn().mockResolvedValue({ discountId: 'disc-1' }),
    endDiscount: jest.fn().mockResolvedValue({ ended: true }),
  };
  const subscriptionOverview = { getOverview: jest.fn() };
  const platformPermissionService = {
    hasActiveMasterBillingGrant: jest.fn(async (userId: string) => userId === DELEGATE_ID),
  };
  const originalEnv = process.env;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = { ...originalEnv };
    delete process.env.IAM_MFA_MASTER_BILLING_DELEGATE_ENABLED;
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  async function createMasterSubscriptionApp() {
    const moduleRef = await Test.createTestingModule({
      controllers: [MasterSubscriptionController],
      providers: [
        { provide: APP_GUARD, useValue: createBillingAuthGuard() },
        Reflector,
        MasterAdminMfaGuard,
        MasterBillingDelegateMfaGuard,
        MasterBillingGuard,
        { provide: PlatformPermissionService, useValue: platformPermissionService },
        {
          provide: PrismaService,
          useValue: { userMfaFactor: { findFirst: jest.fn().mockResolvedValue({ id: 'f1' }) } },
        },
        { provide: IamMfaStepUpService, useValue: { validateGrant: jest.fn() } },
        { provide: BillingSubscriptionAdminService, useValue: subscriptionAdmin },
        { provide: TenantSubscriptionOverviewService, useValue: subscriptionOverview },
        { provide: BillingService, useValue: { getCommercialReadState: jest.fn() } },
      ],
    })
      .overrideGuard(RolesGuard)
      .useValue({
        canActivate: (ctx: {
          switchToHttp: () => {
            getRequest: () => { user?: { platformRole?: string; platformPermissions?: string[] } };
          };
        }) => {
          const user = ctx.switchToHttp().getRequest().user;
          if (user?.platformRole === UserPlatformRole.MASTER_ADMIN) return true;
          return (
            Array.isArray(user?.platformPermissions) &&
            user.platformPermissions.includes(MASTER_BILLING_PLATFORM_PERMISSION)
          );
        },
      })
      .overrideGuard(PermissionsGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const app = moduleRef.createNestApplication();
    await app.init();
    return app;
  }

  const addDiscountBody = {
    lockVersion: 1,
    discountType: 'PERCENTAGE' as const,
    percentBps: 1000,
    validFrom: '2026-01-01T00:00:00.000Z',
    reason: 'SUB-P2-PR-051 regression',
  };

  it('denies tenant ORG_ADMIN from POST discounts (master billing boundary)', async () => {
    const app = await createMasterSubscriptionApp();
    try {
      await request(app.getHttpServer())
        .post(`/admin/billing/organizations/${ORG_B}/subscription/discounts`)
        .set('Authorization', 'Bearer org-admin-token')
        .set('idempotency-key', 'idem-051-org-admin')
        .send(addDiscountBody)
        .expect(403);
      expect(subscriptionAdmin.addDiscount).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it('allows billing delegate to POST discounts with path orgId scoped to command', async () => {
    const app = await createMasterSubscriptionApp();
    try {
      await request(app.getHttpServer())
        .post(`/admin/billing/organizations/${ORG_B}/subscription/discounts`)
        .set('Authorization', 'Bearer billing-delegate-token')
        .set('idempotency-key', 'idem-051-delegate')
        .send(addDiscountBody)
        .expect(201);
      expect(subscriptionAdmin.addDiscount).toHaveBeenCalledWith(
        ORG_B,
        expect.objectContaining({
          actorUserId: DELEGATE_ID,
          idempotencyKey: 'idem-051-delegate',
        }),
        expect.objectContaining({ discountType: 'PERCENTAGE', percentBps: 1000 }),
      );
    } finally {
      await app.close();
    }
  });

  it('requires delegate MFA step-up for discount PATCH when enabled', async () => {
    process.env.IAM_MFA_MASTER_BILLING_DELEGATE_ENABLED = 'true';
    const app = await createMasterSubscriptionApp();
    try {
      const res = await request(app.getHttpServer())
        .patch(`/admin/billing/organizations/${ORG_B}/subscription/discounts/disc-1`)
        .set('Authorization', 'Bearer billing-delegate-token')
        .set('idempotency-key', 'idem-051-patch')
        .send({ lockVersion: 1, percentBps: 1500 })
        .expect(403);
      expect(res.body).toMatchObject({
        code: 'STEP_UP_REQUIRED',
        action: STEP_UP_ACTION.MASTER_SUBSCRIPTION,
      });
      expect(subscriptionAdmin.updateDiscount).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it('denies discount end for unauthenticated callers', async () => {
    const app = await createMasterSubscriptionApp();
    try {
      await request(app.getHttpServer())
        .post(`/admin/billing/organizations/${ORG_B}/subscription/discounts/disc-1/end`)
        .set('idempotency-key', 'idem-051-end')
        .send({ lockVersion: 1 })
        .expect(403);
      expect(subscriptionAdmin.endDiscount).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });
});

describe('SUB-P2-PR-051 — cross-tenant tenant billing HTTP (negative)', () => {
  let app: INestApplication;
  const summaryService = { getSummary: jest.fn().mockResolvedValue({ organizationId: ORG_A }) };
  const subscriptionOverviewService = {
    getOverview: jest.fn().mockResolvedValue({ organizationId: ORG_A }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      controllers: [BillingController],
      providers: [
        { provide: APP_GUARD, useValue: createTenantAuthGuard() },
        Reflector,
        { provide: BillingSummaryService, useValue: summaryService },
        { provide: TenantSubscriptionOverviewService, useValue: subscriptionOverviewService },
      ],
    })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(PermissionsGuard)
      .useValue({ canActivate: () => true })
      .useMocker(() => ({}))
      .compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('denies tenant spoofing orgId on GET billing/summary', async () => {
    await request(app.getHttpServer())
      .get('/billing/summary')
      .query({ orgId: ORG_B })
      .set(...tenantUserHeader(ORG_A))
      .expect(403);
    expect(summaryService.getSummary).not.toHaveBeenCalled();
  });

  it('scopes tenant GET billing/summary to JWT org when orgId omitted', async () => {
    await request(app.getHttpServer())
      .get('/billing/summary')
      .set(...tenantUserHeader(ORG_A))
      .expect(200);
    expect(summaryService.getSummary).toHaveBeenCalledWith(ORG_A);
  });

  it('denies tenant spoofing orgId on GET billing/subscription/overview', async () => {
    await request(app.getHttpServer())
      .get('/billing/subscription/overview')
      .query({ orgId: ORG_B })
      .set(...tenantUserHeader(ORG_A))
      .expect(403);
    expect(subscriptionOverviewService.getOverview).not.toHaveBeenCalled();
  });
});