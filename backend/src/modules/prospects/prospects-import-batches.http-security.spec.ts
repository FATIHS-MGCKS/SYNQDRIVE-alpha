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
import { ProspectsResearchCsvImportBatchService } from './prospects-research-csv-import-batch.service';
import { ProspectsResearchCsvTemplateService } from './prospects-research-csv-template.service';
import {
  prospectsResearchCsvExportServiceProvider,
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

describe('ProspectsController — import batch history HTTP security', () => {
  const platformPermissions = { hasActiveGrant: jest.fn() };
  const batchService = {
    listBatches: jest.fn().mockResolvedValue({
      data: [
        {
          batchId: 'batch-1',
          idempotencyKey: 'key-1',
          status: 'COMMITTED',
          previewId: 'preview-1',
          revisionToken: 'a'.repeat(64),
          contractVersion: '1.1.0-draft',
          contentSha256: 'abc',
          externalResearchNamespace: 'synqdrive.test',
          summary: { admitted: 1, skipped: 0, errors: 0, total: 1 },
          createdByUserId: null,
          committedAt: '2026-12-26T00:00:00.000Z',
          createdAt: '2026-12-26T00:00:00.000Z',
        },
      ],
      meta: { limit: 20, nextCursor: null },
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
        prospectsResearchCsvImportConfirmServiceProvider,
        prospectsAiResearchReviewServiceProvider,
        prospectsAiResearchApplyPreviewServiceProvider,
        prospectsAiResearchApplyConfirmServiceProvider,
  prospectsAiResearchBatchAdmissionServiceProvider,
  prospectsAiResearchOutreachDraftAdmissionServiceProvider,
        prospectsResearchCsvImportPreviewServiceProvider,
        prospectsResearchCsvExportServiceProvider,
        { provide: ProspectsResearchCsvImportBatchService, useValue: batchService },
        {
          provide: ProspectsResearchCsvTemplateService,
          useValue: { getHeaderRowUtf8Bytes: () => Buffer.from('') },
        },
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

  const importUser = {
    id: 'delegate-import',
    platformRole: UserPlatformRole.USER,
    platformPermissions: [PLATFORM_PERMISSION_JWT_VALUES.MASTER_PROSPECTS_IMPORT],
  };

  it('allows delegate with MASTER_PROSPECTS_IMPORT on GET import/batches', async () => {
    platformPermissions.hasActiveGrant.mockImplementation(
      async (_userId: string, key: PlatformPermissionKey) =>
        key === PlatformPermissionKey.MASTER_PROSPECTS_IMPORT,
    );
    const app = await createApp();
    const res = await request(app.getHttpServer())
      .get('/api/v1/admin/prospects/import/batches')
      .set('x-test-user', JSON.stringify(importUser))
      .expect(200);
    expect(res.headers['x-synqdrive-contract-version']).toBe(PRS_RESEARCH_CSV_CONTRACT_VERSION);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].batchId).toBe('batch-1');
    await app.close();
  });
});
