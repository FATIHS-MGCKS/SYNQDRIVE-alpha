/**
 * OPD-02 / SUB-P2-PR-022 — free-license mutation HTTP IAM (CAT-03: no Stripe).
 *
 * Exercises the planned master free-license grant/revoke HTTP surface with the same
 * billing guard stack as `MasterSubscriptionController` until PR-022 wires production handlers.
 */
import {
  Body,
  Controller,
  ForbiddenException,
  Headers,
  Inject,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { UserPlatformRole } from '@prisma/client';
import * as request from 'supertest';
import { RolesGuard } from '@shared/auth/roles.guard';
import { PermissionsGuard } from '@shared/auth/permissions.guard';
import { MasterBillingGuard } from '@shared/auth/master-billing.guard';
import { MasterAdminMfaGuard } from '@shared/auth/master-admin-mfa.guard';
import { MasterBillingDelegateMfaGuard } from '@shared/auth/master-billing-delegate-mfa.guard';
import { RequireMasterBilling } from '@shared/decorators/require-master-billing.decorator';
import { RequireMasterAdminMfa } from '@shared/decorators/require-master-admin-mfa.decorator';
import { MASTER_BILLING_PLATFORM_PERMISSION } from '@shared/decorators/require-master-billing.decorator';
import { STEP_UP_ACTION } from '@modules/iam-mfa/iam-mfa.policy';
import { PrismaService } from '@shared/database/prisma.service';
import { IamMfaStepUpService } from '@modules/iam-mfa/iam-mfa-step-up.service';
import { PlatformPermissionService } from '@modules/users/platform-permissions/platform-permission.service';

const DELEGATE_ID = 'billing-delegate-fl';
const ORG_A = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const ORG_B = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';

const FREE_LICENSE_MUTATION_PORT = 'FREE_LICENSE_MUTATION_PORT';

type GrantBody = {
  lockVersion: number;
  justification: string;
  scopeProductKeys?: string[];
  expiresAt: string;
  delegationProfileId?: string;
};

@Controller('admin/billing/organizations/:orgId/free-license')
@RequireMasterBilling()
@UseGuards(
  RolesGuard,
  PermissionsGuard,
  MasterBillingGuard,
  MasterAdminMfaGuard,
  MasterBillingDelegateMfaGuard,
)
@RequireMasterAdminMfa(STEP_UP_ACTION.MASTER_SUBSCRIPTION)
class FreeLicenseHttpProbeController {
  constructor(
    @Inject(FREE_LICENSE_MUTATION_PORT)
    private readonly grants: {
      grant: (
        organizationId: string,
        input: { actorUserId: string; idempotencyKey?: string } & GrantBody,
      ) => Promise<unknown>;
      revoke: (
        organizationId: string,
        grantId: string,
        input: { actorUserId: string; idempotencyKey?: string; lockVersion: number; reason?: string },
      ) => Promise<unknown>;
    },
  ) {}

  @Post('grants')
  async grant(
    @Param('orgId') orgId: string,
    @Body() body: GrantBody,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: { user?: { id?: string } },
  ) {
    const actorUserId = req.user?.id;
    if (!actorUserId) {
      throw new ForbiddenException('Authentication required');
    }
    return this.grants.grant(orgId, {
      actorUserId,
      idempotencyKey,
      ...body,
    });
  }

  @Post('grants/:grantId/revoke')
  async revoke(
    @Param('orgId') orgId: string,
    @Param('grantId') grantId: string,
    @Body() body: { lockVersion: number; reason?: string },
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: { user?: { id?: string } },
  ) {
    const actorUserId = req.user?.id;
    if (!actorUserId) {
      throw new ForbiddenException('Authentication required');
    }
    return this.grants.revoke(orgId, grantId, {
      actorUserId,
      idempotencyKey,
      lockVersion: body.lockVersion,
      reason: body.reason,
    });
  }
}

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

describe('OPD-02 free-license mutations — HTTP security (SUB-P2-PR-022 contract)', () => {
  const mutationPort = {
    grant: jest.fn(
      async (organizationId: string, input: GrantBody & { actorUserId: string }) => {
        if (!input.delegationProfileId && input.actorUserId !== 'master-1') {
          throw new ForbiddenException({
            code: 'FREE_LICENSE_DELEGATION_PROFILE_REQUIRED',
            message: 'Numeric delegation limits unset — fail-closed deny (OPD-02)',
          });
        }
        if (!input.justification?.trim()) {
          throw new ForbiddenException({
            code: 'FREE_LICENSE_JUSTIFICATION_REQUIRED',
          });
        }
        return { organizationId, grantId: 'grant-1', auditRecorded: true };
      },
    ),
    revoke: jest.fn().mockResolvedValue({ revoked: true, auditRecorded: true }),
  };

  const platformPermissionService = {
    hasActiveMasterBillingGrant: jest.fn(async (userId: string) => userId === DELEGATE_ID),
  };
  const originalEnv = process.env;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = { ...originalEnv };
    process.env.IAM_MFA_MASTER_ADMIN_ENABLED = 'false';
    delete process.env.IAM_MFA_MASTER_BILLING_DELEGATE_ENABLED;
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  async function createApp() {
    const validateGrant = jest.fn();
    const moduleRef = await Test.createTestingModule({
      controllers: [FreeLicenseHttpProbeController],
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
        { provide: IamMfaStepUpService, useValue: { validateGrant } },
        { provide: FREE_LICENSE_MUTATION_PORT, useValue: mutationPort },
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
    return { app, validateGrant };
  }

  const grantBody: GrantBody = {
    lockVersion: 0,
    justification: 'Owner-approved productive access exception',
    scopeProductKeys: ['RENTAL'],
    expiresAt: '2026-12-31T23:59:59.999Z',
  };

  it('denies tenant ORG_ADMIN from POST free-license grants', async () => {
    const { app } = await createApp();
    try {
      await request(app.getHttpServer())
        .post(`/admin/billing/organizations/${ORG_B}/free-license/grants`)
        .set('Authorization', 'Bearer org-admin-token')
        .set('idempotency-key', 'idem-fl-org-admin')
        .send(grantBody)
        .expect(403);
      expect(mutationPort.grant).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it('fail-closed: billing delegate grant without delegation profile denied at mutation layer', async () => {
    const { app } = await createApp();
    try {
      const res = await request(app.getHttpServer())
        .post(`/admin/billing/organizations/${ORG_B}/free-license/grants`)
        .set('Authorization', 'Bearer billing-delegate-token')
        .set('idempotency-key', 'idem-fl-delegate-failclosed')
        .send(grantBody)
        .expect(403);
      expect(res.body).toMatchObject({
        code: 'FREE_LICENSE_DELEGATION_PROFILE_REQUIRED',
      });
      expect(mutationPort.grant).toHaveBeenCalledWith(
        ORG_B,
        expect.objectContaining({ actorUserId: DELEGATE_ID }),
      );
    } finally {
      await app.close();
    }
  });

  it('allows MASTER_ADMIN grant with path orgId scoped to command', async () => {
    const { app } = await createApp();
    try {
      await request(app.getHttpServer())
        .post(`/admin/billing/organizations/${ORG_B}/free-license/grants`)
        .set('Authorization', 'Bearer master-token')
        .set('idempotency-key', 'idem-fl-master')
        .send(grantBody)
        .expect(201);
      expect(mutationPort.grant).toHaveBeenCalledWith(
        ORG_B,
        expect.objectContaining({
          actorUserId: 'master-1',
          justification: grantBody.justification,
        }),
      );
    } finally {
      await app.close();
    }
  });

  it('requires delegate MFA step-up for free-license grant when enabled', async () => {
    process.env.IAM_MFA_MASTER_BILLING_DELEGATE_ENABLED = 'true';
    const { app } = await createApp();
    try {
      const res = await request(app.getHttpServer())
        .post(`/admin/billing/organizations/${ORG_B}/free-license/grants`)
        .set('Authorization', 'Bearer billing-delegate-token')
        .set('idempotency-key', 'idem-fl-mfa')
        .send({ ...grantBody, delegationProfileId: 'delegation-profile-1' })
        .expect(403);
      expect(res.body).toMatchObject({
        code: 'STEP_UP_REQUIRED',
        action: STEP_UP_ACTION.MASTER_SUBSCRIPTION,
      });
      expect(mutationPort.grant).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it('denies unauthenticated free-license revoke', async () => {
    const { app } = await createApp();
    try {
      await request(app.getHttpServer())
        .post(`/admin/billing/organizations/${ORG_B}/free-license/grants/grant-1/revoke`)
        .set('idempotency-key', 'idem-fl-revoke')
        .send({ lockVersion: 1, reason: 'review complete' })
        .expect(403);
      expect(mutationPort.revoke).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });
});