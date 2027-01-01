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
  prospectsAiResearchApplyPreviewServiceProvider,
  prospectsAiResearchBatchAdmissionServiceProvider,
  prospectsAiResearchOutreachDraftAdmissionServiceProvider,
  prospectsAiResearchReviewServiceProvider,
  prospectsCrmActivitiesTasksServiceProvider,
  prospectsLeadScoreServiceProvider,
  prospectsLifecycleServiceProvider,
  prospectsResearchCsvExportServiceProvider,
  prospectsResearchCsvImportBatchServiceProvider,
  prospectsResearchCsvImportConfirmServiceProvider,
  prospectsResearchCsvImportPreviewServiceProvider,
  prospectsResearchCsvTemplateServiceProvider,
} from './prospects-research-csv-template.testing.stub';

describe('ProspectsController — AI outreach draft HTTP security', () => {
  const prospectId = '11111111-1111-4111-8111-111111111111';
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
        prospectsLeadScoreServiceProvider,
        prospectsLifecycleServiceProvider,
        prospectsCrmActivitiesTasksServiceProvider,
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

  const writeUser = {
    id: 'user-write',
    platformRole: UserPlatformRole.USER,
    platformPermissions: [PLATFORM_PERMISSION_JWT_VALUES.MASTER_PROSPECTS_WRITE],
  };

  it('denies outreach draft start when write grant missing', async () => {
    const app = await createApp();
    await request(app.getHttpServer())
      .post(`/api/v1/admin/prospects/${prospectId}/ai/research`)
      .set('x-test-user', JSON.stringify({ id: 'x', platformRole: UserPlatformRole.USER }))
      .send({ flow: 'G', channel: 'email', templateKey: 'intro' })
      .expect(403);
    await app.close();
  });

  it('allows delegate with MASTER_PROSPECTS_WRITE on outreach draft start', async () => {
    platformPermissions.hasActiveGrant.mockImplementation(
      async (_userId: string, key: PlatformPermissionKey) =>
        key === PlatformPermissionKey.MASTER_PROSPECTS_WRITE,
    );
    const app = await createApp();
    await request(app.getHttpServer())
      .post(`/api/v1/admin/prospects/${prospectId}/ai/research`)
      .set('x-test-user', JSON.stringify(writeUser))
      .send({ flow: 'G', channel: 'email', templateKey: 'intro' })
      .expect(201);
    await app.close();
  });
});