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
import { ProspectsResearchCsvImportConfirmService } from './prospects-research-csv-import-confirm.service';
import { ProspectsResearchCsvImportPreviewService } from './prospects-research-csv-import-preview.service';
import { ProspectsResearchCsvTemplateService } from './prospects-research-csv-template.service';
import { ProspectsResearchCsvExportService } from './prospects-research-csv-export.service';
import { ProspectsResearchCsvImportBatchService } from './prospects-research-csv-import-batch.service';
import { ProspectsController } from './prospects.controller';
import { ProspectsService } from './prospects.service';
import {
  prospectsAiResearchApplyConfirmServiceProvider,
  prospectsAiResearchBatchAdmissionServiceProvider,
  prospectsAiResearchOutreachDraftAdmissionServiceProvider,
  prospectsAiResearchApplyPreviewServiceProvider,
  prospectsAiResearchReviewServiceProvider,
  prospectsLeadScoreServiceProvider,
        prospectsLifecycleServiceProvider,
        prospectsCrmActivitiesTasksServiceProvider,
} from './prospects-research-csv-template.testing.stub';

describe('ProspectsController — research CSV import confirm HTTP security', () => {
  const platformPermissions = { hasActiveGrant: jest.fn() };
  const confirmService = {
    confirm: jest.fn().mockResolvedValue({
      batchId: 'batch-1',
      previewId: 'preview-1',
      revisionToken: 'a'.repeat(64),
      idempotencyKey: 'confirm-key',
      summary: { admitted: 1, skipped: 0, errors: 0, total: 1 },
      rows: [],
    }),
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
        { provide: ProspectsResearchCsvImportPreviewService, useValue: {} },
        { provide: ProspectsResearchCsvImportConfirmService, useValue: confirmService },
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
        { provide: ProspectsResearchCsvTemplateService, useValue: {} },
        { provide: ProspectsResearchCsvExportService, useValue: { getResearchExportUtf8Bytes: jest.fn() } },
        {
          provide: ProspectsResearchCsvImportBatchService,
          useValue: { listBatches: jest.fn().mockResolvedValue({ data: [], meta: { limit: 20, nextCursor: null } }) },
        },
        prospectsAiResearchReviewServiceProvider,
        prospectsAiResearchApplyPreviewServiceProvider,
        prospectsAiResearchApplyConfirmServiceProvider,
  prospectsAiResearchBatchAdmissionServiceProvider,
  prospectsAiResearchOutreachDraftAdmissionServiceProvider,
        prospectsLeadScoreServiceProvider,
        prospectsLifecycleServiceProvider,
        prospectsCrmActivitiesTasksServiceProvider,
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

  const importUser = {
    id: 'delegate-import',
    platformRole: UserPlatformRole.USER,
    platformPermissions: [PLATFORM_PERMISSION_JWT_VALUES.MASTER_PROSPECTS_IMPORT],
  };

  it('allows delegate with MASTER_PROSPECTS_IMPORT on POST import/confirm', async () => {
    platformPermissions.hasActiveGrant.mockImplementation(
      async (_userId: string, key: PlatformPermissionKey) =>
        key === PlatformPermissionKey.MASTER_PROSPECTS_IMPORT,
    );
    const app = await createApp();
    const res = await request(app.getHttpServer())
      .post('/api/v1/admin/prospects/import/confirm')
      .set('x-test-user', JSON.stringify(importUser))
      .set('Idempotency-Key', 'confirm-key')
      .send({
        previewId: '00000000-0000-4000-8000-000000000001',
        revisionToken: 'a'.repeat(64),
      });

    expect(res.status).toBe(201);
    expect(res.headers['x-synqdrive-contract-version']).toBe(PRS_RESEARCH_CSV_CONTRACT_VERSION);
    expect(confirmService.confirm).toHaveBeenCalled();
    await app.close();
  });

  it('denies delegate with only READ permission on POST import/confirm', async () => {
    platformPermissions.hasActiveGrant.mockImplementation(
      async (_userId: string, key: PlatformPermissionKey) =>
        key === PlatformPermissionKey.MASTER_PROSPECTS_READ,
    );
    const app = await createApp();
    const res = await request(app.getHttpServer())
      .post('/api/v1/admin/prospects/import/confirm')
      .set(
        'x-test-user',
        JSON.stringify({
          id: 'delegate-read',
          platformRole: UserPlatformRole.USER,
          platformPermissions: [PLATFORM_PERMISSION_JWT_VALUES.MASTER_PROSPECTS_READ],
        }),
      )
      .set('Idempotency-Key', 'confirm-key')
      .send({
        previewId: '00000000-0000-4000-8000-000000000001',
        revisionToken: 'a'.repeat(64),
      });

    expect(res.status).toBe(403);
    await app.close();
  });
});
