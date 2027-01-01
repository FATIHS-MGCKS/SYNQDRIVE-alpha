import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { UserPlatformRole } from '@prisma/client';
import { ProspectResearchAdmissionSource } from '@prisma/client';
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

describe('ProspectsController — research snapshot catalog audit HTTP', () => {
  const prospectId = '11111111-1111-1111-1111-111111111111';
  const snapshotId = '44444444-4444-4444-4444-444444444444';

  const masterAdminAudit = {
    record: jest.fn().mockResolvedValue(undefined),
    recordMfaStepUp: jest.fn().mockResolvedValue(undefined),
  };

  const prospects = {
    listResearchSnapshotsAdmin: jest.fn(),
    findResearchSnapshotAdmin: jest.fn(),
    createResearchSnapshotAdmin: jest.fn(),
    admitResearchSnapshotAdmin: jest.fn(),
    rejectResearchSnapshotAdmin: jest.fn(),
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
    prospects.createResearchSnapshotAdmin.mockResolvedValue({
      id: snapshotId,
      sequenceNumber: 1,
      admissionSource: ProspectResearchAdmissionSource.MANUAL,
      status: 'PENDING',
    });
    prospects.admitResearchSnapshotAdmin.mockResolvedValue({
      id: snapshotId,
      sequenceNumber: 1,
      status: 'ADMITTED',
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

  it('records CREATE audit for research snapshot with prospect entityId', async () => {
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .post(`/api/v1/admin/prospects/${prospectId}/research-snapshots`)
        .set('Authorization', 'Bearer master-token')
        .send({
          rowPayload: { company_name: 'Acme GmbH' },
          admissionSource: ProspectResearchAdmissionSource.MANUAL,
        })
        .expect(201);
      expect(masterAdminAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          auditAction: MasterAdminAuditAction.MASTER_PROSPECT_CATALOG_MUTATION,
          entityId: prospectId,
          metadata: expect.objectContaining({
            operation: 'CREATE',
            resource: 'prospect_research_snapshot',
            prospectId,
            subResourceId: snapshotId,
          }),
        }),
      );
    } finally {
      await app.close();
    }
  });

  it('records UPDATE audit for admit action', async () => {
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .post(`/api/v1/admin/prospects/${prospectId}/research-snapshots/${snapshotId}/admit`)
        .set('Authorization', 'Bearer master-token')
        .expect(201);
      expect(masterAdminAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          entityId: prospectId,
          metadata: expect.objectContaining({
            operation: 'UPDATE',
            resource: 'prospect_research_snapshot',
            snapshotAction: 'ADMIT',
          }),
        }),
      );
    } finally {
      await app.close();
    }
  });
});
