import { APP_GUARD, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { UserPlatformRole } from '@prisma/client';
import * as request from 'supertest';
import { BillingController } from './billing.controller';
import { PricebookService } from './pricebook.service';
import { RolesGuard } from '@shared/auth/roles.guard';
import { PermissionsGuard } from '@shared/auth/permissions.guard';
import { MasterAdminMfaGuard } from '@shared/auth/master-admin-mfa.guard';
import { MasterBillingDelegateMfaGuard } from '@shared/auth/master-billing-delegate-mfa.guard';
import { PrismaService } from '@shared/database/prisma.service';
import { IamMfaStepUpService } from '@modules/iam-mfa/iam-mfa-step-up.service';
import { IamMetricsService } from '@modules/iam-observability/iam-metrics.service';
import { MasterAdminAuditService } from '@modules/activity-log/master-admin-audit.service';
import { PricebookSafeDeleteRuntimeAttestationService } from './pricebook-safe-delete-runtime-attestation.service';

describe('P2 pricebook IAM/MFA — HTTP', () => {
  const originalEnv = process.env;
  const saveDraftVersion = jest.fn().mockResolvedValue({
    id: '00000000-0000-0000-0000-000000000001',
    lockVersion: 1,
  });
  const duplicatePublishedAsDraft = jest.fn().mockResolvedValue({
    id: '00000000-0000-0000-0000-000000000002',
    lockVersion: 0,
  });
  const cancelScheduledPriceVersion = jest.fn().mockResolvedValue({
    id: '00000000-0000-0000-0000-000000000003',
    cancelledAt: new Date().toISOString(),
  });
  const deleteDraftVersion = jest.fn().mockResolvedValue({
    id: '00000000-0000-0000-0000-000000000004',
    deleted: true,
  });
  const pricebook = {
    saveDraftVersion,
    duplicatePublishedAsDraft,
    cancelScheduledPriceVersion,
    deleteDraftVersion,
  };
  const safeDeleteAttestation = { isHttpDeleteEnabled: jest.fn().mockReturnValue(true) };
  const prisma = {
    userMfaFactor: { findFirst: jest.fn().mockResolvedValue({ id: 'factor-1' }) },
  };
  const stepUp = { validateGrant: jest.fn().mockResolvedValue(false) };

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  async function createApp() {
    const moduleRef = await Test.createTestingModule({
      controllers: [BillingController],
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
              if (auth === 'Bearer delegate') {
                req.user = {
                  id: 'delegate-1',
                  platformRole: UserPlatformRole.USER,
                  platformPermissions: ['master-billing'],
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
        MasterAdminMfaGuard,
        MasterBillingDelegateMfaGuard,
        { provide: PricebookService, useValue: pricebook },
        { provide: PricebookSafeDeleteRuntimeAttestationService, useValue: safeDeleteAttestation },
        { provide: PrismaService, useValue: prisma },
        { provide: IamMfaStepUpService, useValue: stepUp },
        {
          provide: IamMetricsService,
          useValue: { recordStepUpDenied: jest.fn() },
        },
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

  const body = {
    lockVersion: 0,
    versionLabel: 'v1',
    effectiveFrom: null,
    tierMode: 'VOLUME',
    tiers: [{ minVehicles: 1, maxVehicles: null, unitPriceCents: 100, sortOrder: 0 }],
  };

  it('admits MASTER_ADMIN when the configured step-up policy is satisfied', async () => {
    process.env.IAM_MFA_MASTER_ADMIN_ENABLED = 'false';
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .put('/admin/billing/price-versions/version-1/draft')
        .set('Authorization', 'Bearer master')
        .send(body)
        .expect(200);
      expect(saveDraftVersion).toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it('rejects a billing delegate from pricebook mutation despite its grant', async () => {
    process.env.IAM_MFA_MASTER_ADMIN_ENABLED = 'false';
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .put('/admin/billing/price-versions/version-1/draft')
        .set('Authorization', 'Bearer delegate')
        .send(body)
        .expect(403);
      expect(saveDraftVersion).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it('applies MASTER_ADMIN-only admission to draft DELETE (P4-PR3)', async () => {
    process.env.IAM_MFA_MASTER_ADMIN_ENABLED = 'false';
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .delete('/admin/billing/price-versions/version-1')
        .set('Authorization', 'Bearer master')
        .expect(200);
      await request(app.getHttpServer())
        .delete('/admin/billing/price-versions/version-1')
        .set('Authorization', 'Bearer delegate')
        .expect(403);
      expect(deleteDraftVersion).toHaveBeenCalledTimes(1);
    } finally {
      await app.close();
    }
  });

  it('applies MASTER_ADMIN-only admission to cancel-scheduled', async () => {
    process.env.IAM_MFA_MASTER_ADMIN_ENABLED = 'false';
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .post('/admin/billing/price-versions/version-1/cancel-scheduled')
        .set('Authorization', 'Bearer master')
        .send({})
        .expect(201);
      await request(app.getHttpServer())
        .post('/admin/billing/price-versions/version-1/cancel-scheduled')
        .set('Authorization', 'Bearer delegate')
        .send({})
        .expect(403);
      expect(cancelScheduledPriceVersion).toHaveBeenCalledTimes(1);
    } finally {
      await app.close();
    }
  });

  it('applies the same MASTER_ADMIN-only runtime admission to atomic duplicate', async () => {
    process.env.IAM_MFA_MASTER_ADMIN_ENABLED = 'false';
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .post('/admin/billing/price-versions/version-1/duplicate')
        .set('Authorization', 'Bearer master')
        .send({})
        .expect(201);
      await request(app.getHttpServer())
        .post('/admin/billing/price-versions/version-1/duplicate')
        .set('Authorization', 'Bearer delegate')
        .send({})
        .expect(403);
      expect(duplicatePublishedAsDraft).toHaveBeenCalledTimes(1);
    } finally {
      await app.close();
    }
  });

  it('rejects unauthenticated callers', async () => {
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .put('/admin/billing/price-versions/version-1/draft')
        .send(body)
        .expect(403);
      expect(saveDraftVersion).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it('rejects MASTER_ADMIN without required MFA step-up', async () => {
    process.env.IAM_MFA_MASTER_ADMIN_ENABLED = 'true';
    process.env.IAM_MFA_ENROLLMENT_ENABLED = 'true';
    process.env.IAM_MFA_PRIVILEGED_ENROLLMENT_REQUIRED = 'true';
    process.env.IAM_MFA_STEP_UP_ENFORCED = 'true';
    const app = await createApp();
    try {
      const response = await request(app.getHttpServer())
        .put('/admin/billing/price-versions/version-1/draft')
        .set('Authorization', 'Bearer master')
        .send(body)
        .expect(403);
      expect(response.body.code).toBe('STEP_UP_REQUIRED');
      expect(saveDraftVersion).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it('rejects an invalid/revoked MFA grant', async () => {
    process.env.IAM_MFA_MASTER_ADMIN_ENABLED = 'true';
    process.env.IAM_MFA_ENROLLMENT_ENABLED = 'true';
    process.env.IAM_MFA_PRIVILEGED_ENROLLMENT_REQUIRED = 'true';
    process.env.IAM_MFA_STEP_UP_ENFORCED = 'true';
    stepUp.validateGrant.mockResolvedValue(false);
    const app = await createApp();
    try {
      const response = await request(app.getHttpServer())
        .put('/admin/billing/price-versions/version-1/draft')
        .set('Authorization', 'Bearer master')
        .set('x-step-up-token', 'revoked')
        .send(body)
        .expect(403);
      expect(['STEP_UP_EXPIRED', 'STEP_UP_REQUIRED']).toContain(response.body.code);
      expect(saveDraftVersion).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });
});
