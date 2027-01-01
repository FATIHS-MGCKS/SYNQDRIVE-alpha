import { Test } from '@nestjs/testing';
import { PlatformPermissionKey, ProspectStatus, UserPlatformRole } from '@prisma/client';
import * as request from 'supertest';
import { MasterAdminMfaGuard } from '@shared/auth/master-admin-mfa.guard';
import { MasterProspectsPermissionGuard } from '@shared/auth/master-prospects-permission.guard';
import { PlatformPermissionService } from '@modules/users/platform-permissions/platform-permission.service';
import { PLATFORM_PERMISSION_JWT_VALUES } from '@modules/users/platform-permissions/platform-permission.constants';
import { MasterCatalogAdminAuditService } from '@modules/activity-log/master-catalog-admin-audit.service';
import { ActivityLogService } from '@modules/activity-log/activity-log.service';
import { MasterAdminAuditService } from '@modules/activity-log/master-admin-audit.service';
import { ProspectsController } from './prospects.controller';
import { ProspectsService } from './prospects.service';
import { ProspectLifecycleService } from './lifecycle/prospect-lifecycle.service';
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
  prospectsCrmActivitiesTasksServiceProvider,
  prospectsResearchCsvImportPreviewServiceProvider,
  prospectsResearchCsvTemplateServiceProvider,
} from './prospects-research-csv-template.testing.stub';

describe('ProspectsController — lifecycle transition HTTP', () => {
  const prospectId = '11111111-1111-1111-1111-111111111111';

  const platformPermissions = {
    hasActiveGrant: jest.fn(),
  };

  const lifecycle = {
    transitionAdmin: jest.fn(),
    listTransitionsAdmin: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    platformPermissions.hasActiveGrant.mockResolvedValue(false);
    lifecycle.transitionAdmin.mockResolvedValue({ id: prospectId, status: ProspectStatus.CONTACTED });
    lifecycle.listTransitionsAdmin.mockResolvedValue({ items: [], nextCursor: null });
  });

  async function createApp() {
    const moduleRef = await Test.createTestingModule({
      controllers: [ProspectsController],
      providers: [
        MasterProspectsPermissionGuard,
        prospectsResearchCsvTemplateServiceProvider,
        prospectsResearchCsvImportPreviewServiceProvider,
        prospectsResearchCsvImportConfirmServiceProvider,
        prospectsResearchCsvExportServiceProvider,
        prospectsResearchCsvImportBatchServiceProvider,
        prospectsAiResearchReviewServiceProvider,
        prospectsAiResearchApplyPreviewServiceProvider,
        prospectsAiResearchApplyConfirmServiceProvider,
        prospectsAiResearchBatchAdmissionServiceProvider,
  prospectsAiResearchOutreachDraftAdmissionServiceProvider,
        prospectsLeadScoreServiceProvider,
        { provide: PlatformPermissionService, useValue: platformPermissions },
        { provide: ProspectsService, useValue: {} },
        { provide: ProspectLifecycleService, useValue: lifecycle },
        prospectsCrmActivitiesTasksServiceProvider,
        { provide: MasterCatalogAdminAuditService, useValue: { recordMutation: jest.fn() } },
        { provide: MasterAdminAuditService, useValue: { record: jest.fn() } },
        { provide: ActivityLogService, useValue: { findMasterCatalogEntityAuditTimeline: jest.fn() } },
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

  it('allows delegate with MASTER_PROSPECTS_LIFECYCLE on POST lifecycle/transition', async () => {
    platformPermissions.hasActiveGrant.mockImplementation(
      async (_userId: string, key: PlatformPermissionKey) =>
        key === PlatformPermissionKey.MASTER_PROSPECTS_LIFECYCLE,
    );
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .post(`/api/v1/admin/prospects/${prospectId}/lifecycle/transition`)
        .set(
          'x-test-user',
          JSON.stringify({
            id: 'delegate-lifecycle',
            platformRole: UserPlatformRole.USER,
            platformPermissions: [PLATFORM_PERMISSION_JWT_VALUES.MASTER_PROSPECTS_LIFECYCLE],
          }),
        )
        .send({ toStatus: ProspectStatus.CONTACTED })
        .expect(201);
      expect(lifecycle.transitionAdmin).toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it('denies delegate without lifecycle grant on POST lifecycle/transition', async () => {
    platformPermissions.hasActiveGrant.mockResolvedValue(false);
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .post(`/api/v1/admin/prospects/${prospectId}/lifecycle/transition`)
        .set(
          'x-test-user',
          JSON.stringify({
            id: 'delegate-read',
            platformRole: UserPlatformRole.USER,
            platformPermissions: [PLATFORM_PERMISSION_JWT_VALUES.MASTER_PROSPECTS_READ],
          }),
        )
        .send({ toStatus: ProspectStatus.CONTACTED })
        .expect(403);
    } finally {
      await app.close();
    }
  });
});
