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
  prospectsAiResearchApplyConfirmServiceProvider,
  prospectsAiResearchBatchAdmissionServiceProvider,
  prospectsAiResearchOutreachDraftAdmissionServiceProvider,
        prospectsLeadScoreServiceProvider,
        prospectsLifecycleServiceProvider,
        prospectsCrmActivitiesTasksServiceProvider,
  prospectsAiResearchApplyPreviewServiceProvider,
  prospectsAiResearchReviewServiceProvider,
  prospectsResearchCsvExportServiceProvider,
  prospectsResearchCsvImportBatchServiceProvider,
  prospectsResearchCsvImportConfirmServiceProvider,
  prospectsResearchCsvImportPreviewServiceProvider,
  prospectsResearchCsvTemplateServiceProvider,
} from './prospects-research-csv-template.testing.stub';

describe('ProspectsController — AI research apply HTTP security', () => {
  const platformPermissions = { hasActiveGrant: jest.fn() };

  beforeEach(() => {
    jest.clearAllMocks();
    platformPermissions.hasActiveGrant.mockResolvedValue(false);
  });

  async function createApp() {
    const moduleRef = await Test.createTestingModule({
      controllers: [ProspectsController],
      providers: [
        MasterProspectsPermissionGuard,
        prospectsResearchCsvTemplateServiceProvider,
        prospectsResearchCsvImportPreviewServiceProvider,
        prospectsResearchCsvImportConfirmServiceProvider,
        prospectsResearchCsvImportBatchServiceProvider,
        prospectsResearchCsvExportServiceProvider,
        prospectsAiResearchReviewServiceProvider,
        prospectsAiResearchApplyPreviewServiceProvider,
        prospectsAiResearchApplyConfirmServiceProvider,
  prospectsAiResearchBatchAdmissionServiceProvider,
  prospectsAiResearchOutreachDraftAdmissionServiceProvider,
        { provide: PlatformPermissionService, useValue: platformPermissions },
        { provide: ProspectsService, useValue: {} },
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

  const readUser = {
    id: 'user-read',
    platformRole: UserPlatformRole.USER,
    platformPermissions: [PLATFORM_PERMISSION_JWT_VALUES.MASTER_PROSPECTS_READ],
  };

  it('denies list when grant missing', async () => {
    const app = await createApp();
    await request(app.getHttpServer())
      .get('/api/v1/admin/prospects/ai/jobs')
      .set('x-test-user', JSON.stringify(readUser))
      .expect(403);
    await app.close();
  });

  it('allows master admin list', async () => {
    const app = await createApp();
    await request(app.getHttpServer())
      .get('/api/v1/admin/prospects/ai/jobs')
      .set(
        'x-test-user',
        JSON.stringify({ id: 'ma', platformRole: UserPlatformRole.MASTER_ADMIN }),
      )
      .expect(200);
    await app.close();
  });

  it('allows operator with READ grant', async () => {
    platformPermissions.hasActiveGrant.mockImplementation(
      async (_userId: string, key: PlatformPermissionKey) =>
        key === PlatformPermissionKey.MASTER_PROSPECTS_READ,
    );
    const app = await createApp();
    await request(app.getHttpServer())
      .get('/api/v1/admin/prospects/ai/jobs')
      .set('x-test-user', JSON.stringify(readUser))
      .expect(200);
    await app.close();
  });
});
