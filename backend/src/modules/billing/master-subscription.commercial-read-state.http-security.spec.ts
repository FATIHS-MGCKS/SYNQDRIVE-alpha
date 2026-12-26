import { APP_GUARD, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { UserPlatformRole } from '@prisma/client';
import * as request from 'supertest';
import { RolesGuard } from '@shared/auth/roles.guard';
import { PermissionsGuard } from '@shared/auth/permissions.guard';
import { MasterBillingGuard } from '@shared/auth/master-billing.guard';
import { MasterAdminMfaGuard } from '@shared/auth/master-admin-mfa.guard';
import { MasterBillingDelegateMfaGuard } from '@shared/auth/master-billing-delegate-mfa.guard';
import { PrismaService } from '@shared/database/prisma.service';
import { IamMfaStepUpService } from '@modules/iam-mfa/iam-mfa-step-up.service';
import { MASTER_BILLING_PLATFORM_PERMISSION } from '@shared/decorators/require-master-billing.decorator';
import { MasterSubscriptionController } from './master-subscription.controller';
import { BillingService } from './billing.service';
import { BillingSubscriptionAdminService } from './billing-subscription-admin.service';
import { TenantSubscriptionOverviewService } from './tenant-subscription-overview.service';
import { PlatformPermissionService } from '@modules/users/platform-permissions/platform-permission.service';

const ORG_ID = '22222222-2222-2222-2222-222222222222';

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
          id: 'billing-delegate-1',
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
          organizationId: 'org-tenant-a',
          platformPermissions: [],
        };
        return true;
      }
      return false;
    },
  };
}

describe('MasterSubscriptionController — commercial-read-state HTTP (SUB-P2-PR-040)', () => {
  const subscriptionAdmin = {
    getContract: jest.fn(),
    createDraft: jest.fn(),
  };
  const subscriptionOverview = { getOverview: jest.fn() };
  const getCommercialReadState = jest.fn();

  const platformPermissionService = {
    hasActiveMasterBillingGrant: jest.fn(async (userId: string) => userId === 'billing-delegate-1'),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    getCommercialReadState.mockResolvedValue({
      organizationId: ORG_ID,
      asOf: '2026-01-01T00:00:00.000Z',
      resolvedAt: '2026-01-01T00:00:00.000Z',
      mutating: false,
      financialActivation: 'NONE',
      providerWrites: 'NONE',
      entitlement: null,
      contract: null,
      dunning: null,
      sectionErrors: [],
    });
  });

  async function createApp() {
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
        { provide: BillingService, useValue: { getCommercialReadState } },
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

  it('GET commercial-read-state delegates to BillingService.getCommercialReadState (IR-040-R4)', async () => {
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .get(`/admin/billing/organizations/${ORG_ID}/subscription/commercial-read-state`)
        .set('Authorization', 'Bearer master-admin-token')
        .expect(200);

      expect(getCommercialReadState).toHaveBeenCalledTimes(1);
      expect(getCommercialReadState).toHaveBeenCalledWith(ORG_ID);
      expect(subscriptionAdmin.createDraft).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it('tenant ORG_ADMIN JWT denied on Master-only commercial-read-state route (IR-040-R3)', async () => {
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .get(`/admin/billing/organizations/${ORG_ID}/subscription/commercial-read-state`)
        .set('Authorization', 'Bearer org-admin-token')
        .expect(403);

      expect(getCommercialReadState).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it('billing delegate can read commercial-read-state without step-up (read-only GET)', async () => {
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .get(`/admin/billing/organizations/${ORG_ID}/subscription/commercial-read-state`)
        .set('Authorization', 'Bearer billing-delegate-token')
        .expect(200);

      expect(getCommercialReadState).toHaveBeenCalledWith(ORG_ID);
    } finally {
      await app.close();
    }
  });
});