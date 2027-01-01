import { Test } from '@nestjs/testing';
import { PlatformPermissionKey, UserPlatformRole } from '@prisma/client';
import * as request from 'supertest';
import { MasterAdminMfaGuard } from '@shared/auth/master-admin-mfa.guard';
import { MasterProspectsPermissionGuard } from '@shared/auth/master-prospects-permission.guard';
import { PlatformPermissionService } from '@modules/users/platform-permissions/platform-permission.service';
import { PLATFORM_PERMISSION_JWT_VALUES } from '@modules/users/platform-permissions/platform-permission.constants';
import { MasterCatalogAdminAuditService } from '@modules/activity-log/master-catalog-admin-audit.service';
import { ActivityLogService } from '@modules/activity-log/activity-log.service';
import { ProspectsController } from './prospects.controller';
import { ProspectsService } from './prospects.service';
import {
  prospectsResearchCsvExportServiceProvider,
        prospectsResearchCsvImportBatchServiceProvider,
  prospectsResearchCsvImportConfirmServiceProvider,
        prospectsAiResearchReviewServiceProvider,
        prospectsAiResearchApplyPreviewServiceProvider,
        prospectsAiResearchApplyConfirmServiceProvider,
  prospectsAiResearchBatchAdmissionServiceProvider,
  prospectsAiResearchOutreachDraftAdmissionServiceProvider,
        prospectsLeadScoreServiceProvider,
        prospectsLifecycleServiceProvider,
        prospectsCrmActivitiesTasksServiceProvider,
  prospectsResearchCsvImportPreviewServiceProvider,
  prospectsResearchCsvTemplateServiceProvider,
} from './prospects-research-csv-template.testing.stub';

describe('ProspectsController — platform permission HTTP', () => {
  const prospects = {
    listAdmin: jest.fn().mockResolvedValue({ data: [], meta: { total: 0, limit: 20 } }),
    createFromDto: jest.fn(),
  };

  const platformPermissions = {
    hasActiveGrant: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    platformPermissions.hasActiveGrant.mockResolvedValue(false);
  });

  async function createApp() {
    const moduleRef = await Test.createTestingModule({
      controllers: [ProspectsController],
      providers: [
        MasterProspectsPermissionGuard,
        { provide: PlatformPermissionService, useValue: platformPermissions },
        { provide: ProspectsService, useValue: prospects },
        prospectsResearchCsvTemplateServiceProvider,
        prospectsResearchCsvImportConfirmServiceProvider,
        prospectsAiResearchReviewServiceProvider,
        prospectsAiResearchApplyPreviewServiceProvider,
        prospectsAiResearchApplyConfirmServiceProvider,
  prospectsAiResearchBatchAdmissionServiceProvider,
  prospectsAiResearchOutreachDraftAdmissionServiceProvider,
        prospectsResearchCsvImportPreviewServiceProvider,
        prospectsResearchCsvExportServiceProvider,
        prospectsResearchCsvImportBatchServiceProvider,
        {
          provide: MasterCatalogAdminAuditService,
          useValue: { recordMutation: jest.fn() },
        },
        {
          provide: ActivityLogService,
          useValue: { findMasterCatalogEntityAuditTimeline: jest.fn() },
        },
      ],
    })
      .overrideGuard(MasterAdminMfaGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const app = moduleRef.createNestApplication();
    app.use((req: { user?: unknown }, _res: unknown, next: () => void) => {
      req.user = (req as { headers?: { 'x-test-user'?: string } }).headers?.['x-test-user']
        ? JSON.parse((req as { headers: { 'x-test-user': string } }).headers['x-test-user'])
        : undefined;
      next();
    });
    app.setGlobalPrefix('api/v1');
    await app.init();
    return app;
  }

  it('allows read delegate with grant + JWT claim on GET list', async () => {
    platformPermissions.hasActiveGrant.mockImplementation(
      async (_userId: string, key: PlatformPermissionKey) =>
        key === PlatformPermissionKey.MASTER_PROSPECTS_READ,
    );
    const app = await createApp();
  try {
      await request(app.getHttpServer())
        .get('/api/v1/admin/prospects')
        .set(
          'x-test-user',
          JSON.stringify({
            id: 'delegate-1',
            platformRole: UserPlatformRole.USER,
            platformPermissions: [PLATFORM_PERMISSION_JWT_VALUES.MASTER_PROSPECTS_READ],
          }),
        )
        .expect(200);
      expect(prospects.listAdmin).toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it('denies read delegate on POST create without write permission', async () => {
    platformPermissions.hasActiveGrant.mockImplementation(
      async (_userId: string, key: PlatformPermissionKey) =>
        key === PlatformPermissionKey.MASTER_PROSPECTS_READ,
    );
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .post('/api/v1/admin/prospects')
        .set(
          'x-test-user',
          JSON.stringify({
            id: 'delegate-1',
            platformRole: UserPlatformRole.USER,
            platformPermissions: [PLATFORM_PERMISSION_JWT_VALUES.MASTER_PROSPECTS_READ],
          }),
        )
        .send({ companyName: 'Acme', businessType: 'RENTAL' })
        .expect(403);
      expect(prospects.createFromDto).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });
});
