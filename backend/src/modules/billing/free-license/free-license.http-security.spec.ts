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
import { PrismaService } from '@shared/database/prisma.service';
import { IamMfaStepUpService } from '@modules/iam-mfa/iam-mfa-step-up.service';
import { IamMetricsService } from '@modules/iam-observability/iam-metrics.service';
import { MasterAdminAuditService } from '@modules/activity-log/master-admin-audit.service';
import { FreeLicenseController } from './free-license.controller';
import { FreeLicenseMutationGuard } from './free-license.guard';
import { FreeLicenseService } from './free-license.service';
import { FREE_LICENSE_DENY_CODE } from './opd02-free-license.pure';

describe('OPD-02 free-license — HTTP security (production controller)', () => {
  const orgId = 'faa710c9-6d91-4079-a7d5-91fdccdec14a';
  const grant = jest.fn();
  const platformPermissions = {
    hasActiveMasterBillingGrant: jest.fn().mockResolvedValue(true),
  };
  const prisma = {
    userMfaFactor: { findFirst: jest.fn().mockResolvedValue({ id: 'factor-1' }) },
  };
  const stepUp = { validateGrant: jest.fn().mockResolvedValue(true) };

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.OPD02_FREE_LICENSE_GOVERNANCE = '1';
  });

  afterEach(() => {
    delete process.env.OPD02_FREE_LICENSE_GOVERNANCE;
  });

  async function createApp() {
    const moduleRef = await Test.createTestingModule({
      controllers: [FreeLicenseController],
      providers: [
        {
          provide: APP_GUARD,
          useValue: {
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
                req.user = {
                  id: 'master-1',
                  platformRole: UserPlatformRole.MASTER_ADMIN,
                };
                return true;
              }
              return false;
            },
          },
        },
        Reflector,
        RolesGuard,
        PermissionsGuard,
        MasterBillingGuard,
        MasterAdminMfaGuard,
        MasterBillingDelegateMfaGuard,
        FreeLicenseMutationGuard,
        { provide: FreeLicenseService, useValue: { grant, revoke: jest.fn() } },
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

  it('routes grant mutations through FreeLicenseController with fail-closed delegation deny', async () => {
    grant.mockImplementation(() => {
      throw new ForbiddenException({
        code: FREE_LICENSE_DENY_CODE.DELEGATION_PROFILE_MISSING,
        message: 'Grant denied — no OPD-02 delegation profile for actor (fail-closed)',
      });
    });

    const app = await createApp();
  await request(app.getHttpServer())
      .post(`/admin/billing/organizations/${orgId}/free-licenses`)
      .set('Authorization', 'Bearer master')
      .send({
        productKeys: ['rental'],
        justification: 'Partner enablement for pilot',
        validTo: '2026-02-01T00:00:00.000Z',
      })
      .expect(403);

    expect(grant).toHaveBeenCalled();
    await app.close();
  });

  it('denies unauthenticated grant mutation', async () => {
    const app = await createApp();
    await request(app.getHttpServer())
      .post(`/admin/billing/organizations/${orgId}/free-licenses`)
      .send({
        productKeys: ['rental'],
        justification: 'Partner enablement for pilot',
      })
      .expect(403);

    expect(grant).not.toHaveBeenCalled();
    await app.close();
  });

  it('returns grant payload when service succeeds (no Stripe / contract conversion)', async () => {
    grant.mockResolvedValue({
      grant: { id: 'grant-1', status: 'ACTIVE', markerType: 'FREE_LICENSE_EXCEPTION' },
      auditId: 'audit-1',
    });

    const app = await createApp();
    const response = await request(app.getHttpServer())
      .post(`/admin/billing/organizations/${orgId}/free-licenses`)
      .set('Authorization', 'Bearer master')
      .send({
        productKeys: ['rental'],
        justification: 'Partner enablement for pilot',
        validTo: '2026-02-01T00:00:00.000Z',
      })
      .expect(201);

    expect(response.body.auditId).toBe('audit-1');
    expect(grant).toHaveBeenCalledWith(
      expect.objectContaining({
        productKeys: ['rental'],
        organizationId: orgId,
      }),
    );
    await app.close();
  });
});