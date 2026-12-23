import { APP_GUARD, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { PlatformPermissionKey, UserPlatformRole } from '@prisma/client';
import * as request from 'supertest';
import { MasterAdminMfaGuard } from '@shared/auth/master-admin-mfa.guard';
import { MasterProspectsPermissionGuard } from '@shared/auth/master-prospects-permission.guard';
import { MasterProspectsDelegateMfaGuard } from '@shared/auth/master-prospects-delegate-mfa.guard';
import { PlatformPermissionService } from '@modules/users/platform-permissions/platform-permission.service';
import { PLATFORM_PERMISSION_JWT_VALUES } from '@modules/users/platform-permissions/platform-permission.constants';
import { PrismaService } from '@shared/database/prisma.service';
import { IamMfaStepUpService } from '@modules/iam-mfa/iam-mfa-step-up.service';
import { STEP_UP_ACTION } from '@modules/iam-mfa/iam-mfa.policy';
import { MasterCatalogAdminAuditService } from '@modules/activity-log/master-catalog-admin-audit.service';
import { ProspectsController } from './prospects.controller';
import { ProspectsService } from './prospects.service';

const DELEGATE_ID = 'prospects-delegate-1';
const PROSPECT_ID = '11111111-1111-1111-1111-111111111111';

function createProspectsAuthGuard() {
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
      if (auth.startsWith('Bearer write-delegate-')) {
        req.user = {
          id: DELEGATE_ID,
          platformRole: UserPlatformRole.USER,
          platformPermissions: [PLATFORM_PERMISSION_JWT_VALUES.MASTER_PROSPECTS_WRITE],
        };
        return true;
      }
      return false;
    },
  };
}

describe('Master prospects delegate MFA — HTTP', () => {
  const prospects = {
    createFromDto: jest.fn().mockResolvedValue({ id: PROSPECT_ID }),
    convertToOrganization: jest.fn().mockResolvedValue({ organizationId: 'org-1' }),
  };

  const platformPermissions = {
    hasActiveGrant: jest.fn(async (userId: string, key: PlatformPermissionKey) => {
      if (userId !== DELEGATE_ID) return false;
      return key === PlatformPermissionKey.MASTER_PROSPECTS_WRITE;
    }),
  };

  const originalEnv = process.env;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = { ...originalEnv, IAM_MFA_MASTER_PROSPECTS_DELEGATE_ENABLED: 'true' };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  async function createApp() {
    const validateGrant = jest.fn();
    const moduleRef = await Test.createTestingModule({
      controllers: [ProspectsController],
      providers: [
        { provide: APP_GUARD, useValue: createProspectsAuthGuard() },
        Reflector,
        MasterProspectsPermissionGuard,
        MasterAdminMfaGuard,
        MasterProspectsDelegateMfaGuard,
        { provide: PlatformPermissionService, useValue: platformPermissions },
        { provide: ProspectsService, useValue: prospects },
        {
          provide: MasterCatalogAdminAuditService,
          useValue: { recordMutation: jest.fn() },
        },
        {
          provide: PrismaService,
          useValue: { userMfaFactor: { findFirst: jest.fn().mockResolvedValue({ id: 'f1' }) } },
        },
        { provide: IamMfaStepUpService, useValue: { validateGrant } },
      ],
    }).compile();

    const app = moduleRef.createNestApplication();
    await app.init();
    return { app, validateGrant };
  }

  it('allows write delegate POST when delegate MFA flag is off (default)', async () => {
    process.env = { ...originalEnv };
    delete process.env.IAM_MFA_MASTER_PROSPECTS_DELEGATE_ENABLED;
    const { app } = await createApp();
    try {
      await request(app.getHttpServer())
        .post('/admin/prospects')
        .set('Authorization', 'Bearer write-delegate-token')
        .send({ companyName: 'Acme', businessType: 'RENTAL' })
        .expect(201);
      expect(prospects.createFromDto).toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it('requires STEP_UP_REQUIRED for write delegate on POST create when flag armed', async () => {
    const { app } = await createApp();
    try {
      const res = await request(app.getHttpServer())
        .post('/admin/prospects')
        .set('Authorization', 'Bearer write-delegate-token')
        .send({ companyName: 'Acme', businessType: 'RENTAL' })
        .expect(403);
      expect(res.body).toMatchObject({
        code: 'STEP_UP_REQUIRED',
        action: STEP_UP_ACTION.MASTER_PLATFORM_SETTINGS,
      });
      expect(prospects.createFromDto).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

});