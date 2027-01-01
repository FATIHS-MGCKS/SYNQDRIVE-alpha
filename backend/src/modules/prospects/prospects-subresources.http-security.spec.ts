import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { UserPlatformRole } from '@prisma/client';
import * as request from 'supertest';
import { MasterAdminMfaGuard } from '@shared/auth/master-admin-mfa.guard';
import { MasterProspectsPermissionGuard } from '@shared/auth/master-prospects-permission.guard';
import { StepUpGuard } from '@shared/auth/step-up.guard';
import { MasterAdminAuditService } from '@modules/activity-log/master-admin-audit.service';
import { MasterAdminAuditAction } from '@modules/activity-log/master-admin-audit.contract';
import { MasterCatalogAdminAuditService } from '@modules/activity-log/master-catalog-admin-audit.service';
import { ActivityLogService } from '@modules/activity-log/activity-log.service';
import { MasterAdminPrivilegedAuditInterceptor } from '@shared/interceptors/master-admin-privileged-audit.interceptor';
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

describe('ProspectsController — sub-resource catalog audit HTTP', () => {
  const prospectId = '11111111-1111-1111-1111-111111111111';
  const contactId = '22222222-2222-2222-2222-222222222222';
  const locationId = '33333333-3333-3333-3333-333333333333';

  const masterAdminAudit = {
    record: jest.fn().mockResolvedValue(undefined),
    recordMfaStepUp: jest.fn().mockResolvedValue(undefined),
  };

  const prospects = {
    listContactsAdmin: jest.fn(),
    createContactAdmin: jest.fn(),
    updateContactAdmin: jest.fn(),
    deleteContactAdmin: jest.fn(),
    listLocationsAdmin: jest.fn(),
    createLocationAdmin: jest.fn(),
    updateLocationAdmin: jest.fn(),
    deleteLocationAdmin: jest.fn(),
    findById: jest.fn(),
    findDetailById: jest.fn(),
    listAdmin: jest.fn(),
    createFromDto: jest.fn(),
    updateFromDto: jest.fn(),
    deleteAdmin: jest.fn(),
    importRows: jest.fn(),
    convertToOrganization: jest.fn(),
  };

  const activityLog = {
    findMasterCatalogEntityAuditTimeline: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prospects.createContactAdmin.mockResolvedValue({
      id: contactId,
      isPrimary: true,
      contactName: 'Ada',
    });
    prospects.deleteLocationAdmin.mockResolvedValue({
      id: locationId,
      isPrimary: false,
      city: 'Berlin',
    });
  });

  async function createApp() {
    const moduleRef = await Test.createTestingModule({
      controllers: [ProspectsController],
      providers: [
        MasterCatalogAdminAuditService,
        { provide: MasterAdminAuditService, useValue: masterAdminAudit },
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
        { provide: ActivityLogService, useValue: activityLog },
        MasterAdminPrivilegedAuditInterceptor,
        GlobalExceptionFilter,
        { provide: APP_FILTER, useClass: GlobalExceptionFilter },
        { provide: APP_INTERCEPTOR, useClass: MasterAdminPrivilegedAuditInterceptor },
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

  it('records CREATE audit for prospect contact with prospect entityId', async () => {
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .post(`/api/v1/admin/prospects/${prospectId}/contacts`)
        .set('Authorization', 'Bearer master-token')
        .send({ contactName: 'Ada', isPrimary: true })
        .expect(201);
      expect(masterAdminAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          auditAction: MasterAdminAuditAction.MASTER_PROSPECT_CATALOG_MUTATION,
          entityId: prospectId,
          metadata: expect.objectContaining({
            operation: 'CREATE',
            resource: 'prospect_contact',
            prospectId,
            subResourceId: contactId,
          }),
        }),
      );
    } finally {
      await app.close();
    }
  });

  it('records DELETE audit for prospect location', async () => {
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .delete(`/api/v1/admin/prospects/${prospectId}/locations/${locationId}`)
        .set('Authorization', 'Bearer master-token')
        .expect(200);
      expect(masterAdminAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          entityId: prospectId,
          metadata: expect.objectContaining({
            operation: 'DELETE',
            resource: 'prospect_location',
            subResourceId: locationId,
          }),
        }),
      );
    } finally {
      await app.close();
    }
  });
});
