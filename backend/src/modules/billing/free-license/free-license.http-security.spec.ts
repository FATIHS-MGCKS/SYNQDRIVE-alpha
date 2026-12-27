/**
 * OPD-02 / SUB-P2-PR-022 — free-license HTTP security on production `FreeLicenseController`.
 * SUB-P2-PR-051 regression bundle consumes this suite (CAT-03: no Stripe).
 */
import { APP_GUARD, Reflector } from '@nestjs/core';
import { ForbiddenException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { UserPlatformRole } from '@prisma/client';
import * as request from 'supertest';
import { PlatformPermissionService } from '@modules/users/platform-permissions/platform-permission.service';
import { RolesGuard } from '@shared/auth/roles.guard';
import { PermissionsGuard } from '@shared/auth/permissions.guard';
import { MasterBillingGuard } from '@shared/auth/master-billing.guard';
import { MasterAdminMfaGuard } from '@shared/auth/master-admin-mfa.guard';
import { MasterBillingDelegateMfaGuard } from '@shared/auth/master-billing-delegate-mfa.guard';
import { MASTER_BILLING_PLATFORM_PERMISSION } from '@shared/decorators/require-master-billing.decorator';
import { PrismaService } from '@shared/database/prisma.service';
import { IamMfaStepUpService } from '@modules/iam-mfa/iam-mfa-step-up.service';
import { IamMetricsService } from '@modules/iam-observability/iam-metrics.service';
import { MasterAdminAuditService } from '@modules/activity-log/master-admin-audit.service';
import { STEP_UP_ACTION } from '@modules/iam-mfa/iam-mfa.policy';
import { BillingFinancialPermissionGuard } from '../billing-financial-permission.guard';
import { FreeLicenseController } from './free-license.controller';
import { FreeLicenseService } from './free-license.service';
import { FREE_LICENSE_DENY_CODE } from './opd02-free-license.pure';

const DELEGATE_ID = 'billing-delegate-fl';
const ORG_ID = 'faa710c9-6d91-4079-a7d5-91fdccdec14a';
const ORG_OTHER = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';

function billingHttpAuthGuard() {
  return {
    canActivate: (context: {
      switchToHttp: () => {
        getRequest: () => {
          headers: Record<string, string>;
          user?: Record<string, unknown>;
        };
      };
    }) => {
      const req = context.switchToHttp().getRequest();
      const auth = String(req.headers.authorization ?? '');
      if (auth === 'Bearer master') {
        req.user = { id: 'master-1', platformRole: UserPlatformRole.MASTER_ADMIN };
        return true;
      }
      if (auth === 'Bearer delegate') {
        req.user = {
          id: DELEGATE_ID,
          platformRole: UserPlatformRole.USER,
          platformPermissions: [MASTER_BILLING_PLATFORM_PERMISSION],
        };
        return true;
      }
      if (auth === 'Bearer org-admin') {
        req.user = {
          id: 'org-admin-1',
          platformRole: UserPlatformRole.USER,
          membershipRole: 'ORG_ADMIN',
          organizationId: ORG_ID,
          platformPermissions: [],
        };
        return true;
      }
      return false;
    },
  };
}

const grantBody = {
  productKeys: ['rental'],
  justification: 'Partner enablement for pilot',
  validTo: '2026-02-01T00:00:00.000Z',
};

describe('OPD-02 free-license — HTTP security (production FreeLicenseController)', () => {
  const grant = jest.fn();
  const revoke = jest.fn();
  const platformPermissions = {
    hasActiveMasterBillingGrant: jest.fn(async (userId: string) => userId === DELEGATE_ID),
  };
  const prisma = {
    userMfaFactor: { findFirst: jest.fn().mockResolvedValue({ id: 'factor-1' }) },
    organizationMembership: { findFirst: jest.fn() },
  };
  const stepUp = { validateGrant: jest.fn().mockResolvedValue(true) };
  const originalEnv = process.env;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = { ...originalEnv, OPD02_FREE_LICENSE_GOVERNANCE: '1' };
    process.env.IAM_MFA_MASTER_ADMIN_ENABLED = 'false';
    delete process.env.IAM_MFA_MASTER_BILLING_DELEGATE_ENABLED;
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  async function createApp() {
    const moduleRef = await Test.createTestingModule({
      controllers: [FreeLicenseController],
      providers: [
        { provide: APP_GUARD, useValue: billingHttpAuthGuard() },
        Reflector,
        RolesGuard,
        PermissionsGuard,
        MasterBillingGuard,
        MasterAdminMfaGuard,
        MasterBillingDelegateMfaGuard,
        BillingFinancialPermissionGuard,
        { provide: FreeLicenseService, useValue: { grant, revoke } },
        { provide: PlatformPermissionService, useValue: platformPermissions },
        { provide: PrismaService, useValue: prisma },
        { provide: IamMfaStepUpService, useValue: stepUp },
        { provide: IamMetricsService, useValue: { recordStepUpDenied: jest.fn() } },
        {
          provide: MasterAdminAuditService,
          useValue: { recordMfaStepUp: jest.fn() },
        },
      ],
    })
      .useMocker(() => ({}))
      .compile();
    const app = moduleRef.createNestApplication();
    await app.init();
    return app;
  }

  it('routes grant mutations through FreeLicenseService with fail-closed delegation deny', async () => {
    grant.mockImplementation(() => {
      throw new ForbiddenException({
        code: FREE_LICENSE_DENY_CODE.DELEGATION_PROFILE_MISSING,
        message: 'Grant denied — no OPD-02 delegation profile for actor (fail-closed)',
      });
    });

    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .post(`/admin/billing/organizations/${ORG_ID}/free-licenses`)
        .set('Authorization', 'Bearer master')
        .send(grantBody)
        .expect(403);
      expect(grant).toHaveBeenCalledWith(
        expect.objectContaining({
          organizationId: ORG_ID,
          targetOrganizationId: ORG_ID,
          actorUserId: 'master-1',
        }),
      );
    } finally {
      await app.close();
    }
  });

  it('denies unauthenticated grant mutation', async () => {
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .post(`/admin/billing/organizations/${ORG_ID}/free-licenses`)
        .send(grantBody)
        .expect(403);
      expect(grant).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it('returns grant payload when service succeeds (no Stripe / contract conversion)', async () => {
    grant.mockResolvedValue({
      grant: { id: 'grant-1', status: 'ACTIVE', markerType: 'FREE_LICENSE_EXCEPTION' },
      auditId: 'audit-1',
    });

    const app = await createApp();
    try {
      const response = await request(app.getHttpServer())
        .post(`/admin/billing/organizations/${ORG_OTHER}/free-licenses`)
        .set('Authorization', 'Bearer master')
        .send(grantBody)
        .expect(201);
      expect(response.body.auditId).toBe('audit-1');
      expect(grant).toHaveBeenCalledWith(
        expect.objectContaining({
          organizationId: ORG_OTHER,
          actorUserId: 'master-1',
        }),
      );
    } finally {
      await app.close();
    }
  });

  it('denies tenant ORG_ADMIN without master-billing platform access', async () => {
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .post(`/admin/billing/organizations/${ORG_ID}/free-licenses`)
        .set('Authorization', 'Bearer org-admin')
        .send(grantBody)
        .expect(403);
      expect(grant).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it('requires billing-delegate MFA step-up for grant when delegate MFA is enabled', async () => {
    process.env.IAM_MFA_MASTER_BILLING_DELEGATE_ENABLED = 'true';
    const app = await createApp();
    try {
      const res = await request(app.getHttpServer())
        .post(`/admin/billing/organizations/${ORG_ID}/free-licenses`)
        .set('Authorization', 'Bearer delegate')
        .send(grantBody)
        .expect(403);
      expect(res.body).toMatchObject({
        code: 'STEP_UP_REQUIRED',
        action: STEP_UP_ACTION.MASTER_BILLING,
      });
      expect(grant).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it('denies unauthenticated revoke mutation', async () => {
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .post(`/admin/billing/organizations/${ORG_ID}/free-licenses/grant-1/revoke`)
        .send({ reason: 'Pilot completed' })
        .expect(403);
      expect(revoke).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });
});