import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { PlatformPermissionKey, UserPlatformRole } from '@prisma/client';
import * as request from 'supertest';
import { MasterAdminMfaGuard } from '@shared/auth/master-admin-mfa.guard';
import { MasterProspectsPermissionGuard } from '@shared/auth/master-prospects-permission.guard';
import { StepUpGuard } from '@shared/auth/step-up.guard';
import { MasterAdminAuditService } from '@modules/activity-log/master-admin-audit.service';
import { MasterAdminAuditAction } from '@modules/activity-log/master-admin-audit.contract';
import { MasterCatalogAdminAuditService } from '@modules/activity-log/master-catalog-admin-audit.service';
import { ActivityLogService } from '@modules/activity-log/activity-log.service';
import { PlatformPermissionService } from '@modules/users/platform-permissions/platform-permission.service';
import { PLATFORM_PERMISSION_JWT_VALUES } from '@modules/users/platform-permissions/platform-permission.constants';
import { MasterAdminPrivilegedAuditInterceptor } from '@shared/interceptors/master-admin-privileged-audit.interceptor';
import { GlobalExceptionFilter } from '@shared/filters/global-exception.filter';
import { STEP_UP_ACTION } from '@modules/iam-mfa/iam-mfa.policy';
import {
  closeMasterAdminMfaHttpHarness,
  createMasterAdminAuthGuard,
  createMasterAdminMfaHttpHarness,
  installMfaEnforcedEnvForSuite,
} from '@shared/auth/testing/master-admin-mfa-http.integration.harness';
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

describe('ProspectsController — DELETE admin archive HTTP security', () => {
  const prospectId = '11111111-1111-1111-1111-111111111111';

  const masterAdminAudit = {
    record: jest.fn().mockResolvedValue(undefined),
    recordMfaStepUp: jest.fn().mockResolvedValue(undefined),
  };

  const prospects = {
    deleteAdmin: jest.fn(),
  };

  const platformPermissions = {
    hasActiveGrant: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prospects.deleteAdmin.mockResolvedValue({ id: prospectId });
    platformPermissions.hasActiveGrant.mockResolvedValue(false);
  });

  async function createDelegatedApp() {
    const moduleRef = await Test.createTestingModule({
      controllers: [ProspectsController],
      providers: [
        MasterProspectsPermissionGuard,
        { provide: PlatformPermissionService, useValue: platformPermissions },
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
        MasterAdminPrivilegedAuditInterceptor,
        GlobalExceptionFilter,
        { provide: APP_FILTER, useClass: GlobalExceptionFilter },
        { provide: APP_INTERCEPTOR, useClass: MasterAdminPrivilegedAuditInterceptor },
        { provide: APP_GUARD, useValue: createMasterAdminAuthGuard() },
      ],
    })
      .overrideGuard(StepUpGuard)
      .useValue({ canActivate: () => true })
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

  it('denies delegate without MASTER_PROSPECTS_RETENTION_ADMIN on DELETE', async () => {
    platformPermissions.hasActiveGrant.mockImplementation(
      async (_userId: string, key: PlatformPermissionKey) =>
        key === PlatformPermissionKey.MASTER_PROSPECTS_READ,
    );
    const app = await createDelegatedApp();
    try {
      await request(app.getHttpServer())
        .delete(`/api/v1/admin/prospects/${prospectId}`)
        .set(
          'x-test-user',
          JSON.stringify({
            id: 'delegate-1',
            platformRole: UserPlatformRole.USER,
            platformPermissions: [PLATFORM_PERMISSION_JWT_VALUES.MASTER_PROSPECTS_READ],
          }),
        )
        .expect(403);
      expect(prospects.deleteAdmin).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it('records exactly one catalog DELETE audit on successful archive', async () => {
    const app = await createDelegatedApp();
    try {
      await request(app.getHttpServer())
        .delete(`/api/v1/admin/prospects/${prospectId}`)
        .set('Authorization', 'Bearer master-token')
        .expect(200);
      expect(prospects.deleteAdmin).toHaveBeenCalledWith(prospectId, expect.any(String));
      expect(masterAdminAudit.record).toHaveBeenCalledTimes(1);
      expect(masterAdminAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          auditAction: MasterAdminAuditAction.MASTER_PROSPECT_CATALOG_MUTATION,
          entityId: prospectId,
          metadata: expect.objectContaining({ operation: 'DELETE', resource: 'prospect' }),
        }),
      );
    } finally {
      await app.close();
    }
  });
});

describe('ProspectsController — DELETE MFA step-up', () => {
  installMfaEnforcedEnvForSuite();

  it('returns STEP_UP_REQUIRED without token on DELETE', async () => {
    const prospects = { deleteAdmin: jest.fn() };
    const harness = await createMasterAdminMfaHttpHarness({
      controller: ProspectsController,
      providers: [
        MasterProspectsPermissionGuard,
        {
          provide: PlatformPermissionService,
          useValue: { hasActiveGrant: jest.fn().mockResolvedValue(false) },
        },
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
        { provide: MasterCatalogAdminAuditService, useValue: { recordMutation: jest.fn() } },
        {
          provide: ActivityLogService,
          useValue: { findMasterCatalogEntityAuditTimeline: jest.fn() },
        },
      ],
    });
    try {
      const res = await request(harness.app.getHttpServer())
        .delete('/admin/prospects/11111111-1111-1111-1111-111111111111')
        .set('Authorization', 'Bearer master-token')
        .expect(403);
      expect(res.body).toMatchObject({
        code: 'STEP_UP_REQUIRED',
        action: STEP_UP_ACTION.MASTER_PLATFORM_SETTINGS,
      });
      expect(prospects.deleteAdmin).not.toHaveBeenCalled();
    } finally {
      await closeMasterAdminMfaHttpHarness(harness);
    }
  });
});
