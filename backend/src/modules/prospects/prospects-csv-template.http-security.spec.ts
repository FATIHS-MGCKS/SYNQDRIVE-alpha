import { Test } from '@nestjs/testing';
import { PlatformPermissionKey, UserPlatformRole } from '@prisma/client';
import * as request from 'supertest';
import { MasterAdminMfaGuard } from '@shared/auth/master-admin-mfa.guard';
import { MasterProspectsPermissionGuard } from '@shared/auth/master-prospects-permission.guard';
import { PlatformPermissionService } from '@modules/users/platform-permissions/platform-permission.service';
import { PLATFORM_PERMISSION_JWT_VALUES } from '@modules/users/platform-permissions/platform-permission.constants';
import { MasterCatalogAdminAuditService } from '@modules/activity-log/master-catalog-admin-audit.service';
import { ActivityLogService } from '@modules/activity-log/activity-log.service';
import { PRS_RESEARCH_CSV_CONTRACT_VERSION } from './prospect-legacy-row-mapper';
import {
  PRS_RESEARCH_CSV_TEMPLATE_DOWNLOAD_FILENAME,
  PRS_RESEARCH_CSV_TEMPLATE_COLUMN_COUNT,
} from './prospects-research-csv-template.constants';
import { ProspectsResearchCsvTemplateService } from './prospects-research-csv-template.service';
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
} from './prospects-research-csv-template.testing.stub';
import { ProspectsController } from './prospects.controller';
import { ProspectsService } from './prospects.service';

describe('ProspectsController — research CSV template HTTP security', () => {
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
        ProspectsResearchCsvTemplateService,
        prospectsResearchCsvImportConfirmServiceProvider,
        prospectsAiResearchReviewServiceProvider,
        prospectsAiResearchApplyPreviewServiceProvider,
        prospectsAiResearchApplyConfirmServiceProvider,
  prospectsAiResearchBatchAdmissionServiceProvider,
  prospectsAiResearchOutreachDraftAdmissionServiceProvider,
        prospectsResearchCsvImportPreviewServiceProvider,
        prospectsResearchCsvExportServiceProvider,
        prospectsResearchCsvImportBatchServiceProvider,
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

  it('allows delegate with MASTER_PROSPECTS_IMPORT grant on GET csv/template', async () => {
    platformPermissions.hasActiveGrant.mockImplementation(
      async (_userId: string, key: PlatformPermissionKey) =>
        key === PlatformPermissionKey.MASTER_PROSPECTS_IMPORT,
    );
    const app = await createApp();
    try {
      const res = await request(app.getHttpServer())
        .get('/api/v1/admin/prospects/csv/template')
        .set(
          'x-test-user',
          JSON.stringify({
            id: 'delegate-import',
            platformRole: UserPlatformRole.USER,
            platformPermissions: [PLATFORM_PERMISSION_JWT_VALUES.MASTER_PROSPECTS_IMPORT],
          }),
        )
        .expect(200);
      expect(res.headers['content-type']).toMatch(/text\/csv/);
      expect(res.headers['x-synqdrive-contract-version']).toBe(PRS_RESEARCH_CSV_CONTRACT_VERSION);
      expect(res.headers['content-disposition']).toContain(PRS_RESEARCH_CSV_TEMPLATE_DOWNLOAD_FILENAME);
      const bodyLine = res.text.trimEnd();
      expect(bodyLine.split(',')).toHaveLength(PRS_RESEARCH_CSV_TEMPLATE_COLUMN_COUNT);
    } finally {
      await app.close();
    }
  });

  it('denies delegate with only READ permission on GET csv/template', async () => {
    platformPermissions.hasActiveGrant.mockImplementation(
      async (_userId: string, key: PlatformPermissionKey) =>
        key === PlatformPermissionKey.MASTER_PROSPECTS_READ,
    );
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .get('/api/v1/admin/prospects/csv/template')
        .set(
          'x-test-user',
          JSON.stringify({
            id: 'delegate-read',
            platformRole: UserPlatformRole.USER,
            platformPermissions: [PLATFORM_PERMISSION_JWT_VALUES.MASTER_PROSPECTS_READ],
          }),
        )
        .expect(403);
    } finally {
      await app.close();
    }
  });
});
