import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { UserPlatformRole } from '@prisma/client';
import * as request from 'supertest';
import { MasterAdminMfaGuard } from '@shared/auth/master-admin-mfa.guard';
import { MasterProspectsPermissionGuard } from '@shared/auth/master-prospects-permission.guard';
import { StepUpGuard } from '@shared/auth/step-up.guard';
import { MasterAdminAuditService } from '@modules/activity-log/master-admin-audit.service';
import { ActivityLogService } from '@modules/activity-log/activity-log.service';
import { MasterCatalogAdminAuditService } from '@modules/activity-log/master-catalog-admin-audit.service';
import { GlobalExceptionFilter } from '@shared/filters/global-exception.filter';
import { createMasterAdminAuthGuard } from '@shared/auth/testing/master-admin-mfa-http.integration.harness';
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

describe('ProspectsController — catalog activity timeline HTTP', () => {
  const prospectId = '11111111-1111-1111-1111-111111111111';

  const activityTimeline = {
    data: [
      {
        id: 'log-1',
        action: 'Created',
        actionRaw: 'CREATE',
        entity: 'Admin Operation',
        entityRaw: 'ADMIN_OPERATION',
        entityId: prospectId,
        description: 'Master admin prospect catalog create on prospect',
        userName: 'Admin User',
        organizationName: 'Plattform',
        organizationId: null,
        createdAt: '2026-12-23T10:00:00.000Z',
        reason: null,
        result: 'success',
        auditDomain: 'MASTER_ADMIN',
        level: 'INFO',
      },
    ],
    meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
  };

  const activityLogService = {
    findMasterCatalogEntityAuditTimeline: jest.fn().mockResolvedValue(activityTimeline),
  };

  const prospects = {
    findById: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prospects.findById.mockResolvedValue({ id: prospectId, notes: null, lastContactedAt: null });
  });

  async function createApp() {
    const moduleRef = await Test.createTestingModule({
      controllers: [ProspectsController],
      providers: [
        MasterCatalogAdminAuditService,
        { provide: MasterAdminAuditService, useValue: { record: jest.fn() } },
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
        { provide: ActivityLogService, useValue: activityLogService },
        GlobalExceptionFilter,
        { provide: APP_FILTER, useClass: GlobalExceptionFilter },
        { provide: APP_GUARD, useValue: createMasterAdminAuthGuard() },
      ],
    })
      .overrideGuard(MasterProspectsPermissionGuard)
      .useValue({
        canActivate: (ctx: {
          switchToHttp: () => { getRequest: () => { user?: { platformRole?: string } } };
        }) => ctx.switchToHttp().getRequest().user?.platformRole === UserPlatformRole.MASTER_ADMIN,
      })
      .overrideGuard(StepUpGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(MasterAdminMfaGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
    return app;
  }

  it('returns paginated catalog semantic audit timeline for prospect', async () => {
    const app = await createApp();
    try {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/admin/prospects/${prospectId}/activity`)
        .set('Authorization', 'Bearer master-token')
        .expect(200);
      expect(res.body).toEqual(activityTimeline);
      expect(activityLogService.findMasterCatalogEntityAuditTimeline).toHaveBeenCalledWith(
        expect.objectContaining({ entityId: prospectId }),
      );
      expect(prospects.findById).toHaveBeenCalledWith(prospectId);
    } finally {
      await app.close();
    }
  });

  it('returns 404 when prospect is missing', async () => {
    prospects.findById.mockResolvedValue(null);
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .get(`/api/v1/admin/prospects/${prospectId}/activity`)
        .set('Authorization', 'Bearer master-token')
        .expect(404);
      expect(activityLogService.findMasterCatalogEntityAuditTimeline).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });
});
