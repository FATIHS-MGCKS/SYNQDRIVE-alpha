import { NotImplementedException } from '@nestjs/common';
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
import {
  ImportProspectsValidationPipe,
  ProspectImportCrmGuardPipe,
  ProspectUpdateCrmGuardPipe,
} from './dto';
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

describe('ProspectsController — catalog semantic admin audit HTTP', () => {
  const prospectId = '11111111-1111-1111-1111-111111111111';
  const orgId = '22222222-2222-2222-2222-222222222222';

  const masterAdminAudit = {
    record: jest.fn().mockResolvedValue(undefined),
    recordMfaStepUp: jest.fn().mockResolvedValue(undefined),
  };

  const prospects = {
    createFromDto: jest.fn(),
    updateFromDto: jest.fn(),
    deleteAdmin: jest.fn(),
    importRows: jest.fn(),
    convertToOrganization: jest.fn(),
  };

  const validCreateBody = {
    companyName: 'Acme GmbH',
    businessType: 'RENTAL',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prospects.createFromDto.mockResolvedValue({ id: prospectId });
    prospects.updateFromDto.mockResolvedValue({ id: prospectId });
    prospects.deleteAdmin.mockResolvedValue({ id: prospectId });
    prospects.importRows.mockResolvedValue({ count: 2 });
    prospects.convertToOrganization.mockResolvedValue({ organizationId: orgId });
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
        {
          provide: ActivityLogService,
          useValue: { findMasterCatalogEntityAuditTimeline: jest.fn() },
        },
        ImportProspectsValidationPipe,
        ProspectImportCrmGuardPipe,
        ProspectUpdateCrmGuardPipe,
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

  it('records CREATE semantic audit without generic success audit', async () => {
    const app = await createApp();
    try {
      const res = await request(app.getHttpServer())
        .post('/api/v1/admin/prospects')
        .set('Authorization', 'Bearer master-token')
        .send(validCreateBody)
        .expect(201);
      expect(res.body.id).toBe(prospectId);
      expect(masterAdminAudit.record).toHaveBeenCalledTimes(1);
      expect(masterAdminAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          auditAction: MasterAdminAuditAction.MASTER_PROSPECT_CATALOG_MUTATION,
          entityId: prospectId,
          httpStatus: 201,
          metadata: expect.objectContaining({ operation: 'CREATE', resource: 'prospect' }),
        }),
      );
    } finally {
      await app.close();
    }
  });

  it('records UPDATE semantic audit with updated field names', async () => {
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .patch(`/api/v1/admin/prospects/${prospectId}`)
        .set('Authorization', 'Bearer master-token')
        .send({ companyName: 'Acme Updated' })
        .expect(200);
      expect(masterAdminAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          auditAction: MasterAdminAuditAction.MASTER_PROSPECT_CATALOG_MUTATION,
          metadata: expect.objectContaining({ operation: 'UPDATE' }),
          changeSummary: expect.stringContaining('companyName'),
        }),
      );
    } finally {
      await app.close();
    }
  });

  it('records DELETE semantic audit', async () => {
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .delete(`/api/v1/admin/prospects/${prospectId}`)
        .set('Authorization', 'Bearer master-token')
        .expect(200);
      expect(masterAdminAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          auditAction: MasterAdminAuditAction.MASTER_PROSPECT_CATALOG_MUTATION,
          metadata: expect.objectContaining({ operation: 'DELETE' }),
        }),
      );
    } finally {
      await app.close();
    }
  });

  it('records IMPORT semantic audit with import count', async () => {
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .post('/api/v1/admin/prospects/import')
        .set('Authorization', 'Bearer master-token')
        .send([validCreateBody, validCreateBody])
        .expect(201);
      expect(masterAdminAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          entityId: 'prospect_import',
          metadata: expect.objectContaining({ operation: 'IMPORT', importCount: 2 }),
        }),
      );
    } finally {
      await app.close();
    }
  });

  it('returns 501 for convert when saga is P7-deferred and skips catalog audit', async () => {
    prospects.convertToOrganization.mockRejectedValue(
      new NotImplementedException({
        code: 'PRS_CONVERSION_DEFERRED_P7',
        message: 'deferred',
      }),
    );
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .post(`/api/v1/admin/prospects/${prospectId}/convert`)
        .set('Authorization', 'Bearer master-token')
        .expect(501);
      expect(prospects.convertToOrganization).toHaveBeenCalledWith(prospectId);
      const convertMutationAudit = masterAdminAudit.record.mock.calls.some((call) =>
        String(call[0]?.metadata?.operation ?? '').includes('CONVERT'),
      );
      expect(convertMutationAudit).toBe(false);
    } finally {
      await app.close();
    }
  });

  it('records unauthorized via privileged failure audit only', async () => {
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .post('/api/v1/admin/prospects')
        .set('Authorization', 'Bearer member-token')
        .send({ companyName: 'Acme' })
        .expect(403);
      expect(prospects.createFromDto).not.toHaveBeenCalled();
      expect(masterAdminAudit.record).toHaveBeenCalledTimes(1);
      expect(masterAdminAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          auditAction: MasterAdminAuditAction.PRIVILEGED_MUTATION_DENIED,
        }),
      );
    } finally {
      await app.close();
    }
  });

  it('does not record catalog success audit when create throws', async () => {
    prospects.createFromDto.mockRejectedValue(new Error('db_error'));
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .post('/api/v1/admin/prospects')
        .set('Authorization', 'Bearer master-token')
        .send(validCreateBody)
        .expect(500);
      expect(
        masterAdminAudit.record.mock.calls.some(
          (c) => c[0]?.auditAction === MasterAdminAuditAction.MASTER_PROSPECT_CATALOG_MUTATION,
        ),
      ).toBe(false);
    } finally {
      await app.close();
    }
  });
});
