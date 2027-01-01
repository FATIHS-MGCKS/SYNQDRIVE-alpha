import { readFileSync } from 'node:fs';
import { join } from 'node:path';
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
import { PRS_RESEARCH_CSV_EXAMPLES_FIXTURE_RELATIVE } from './prospects-research-csv-template.constants';
import { ProspectsResearchCsvParseService } from './prospects-research-csv-parse.service';
import { ProspectsResearchCsvImportPreviewService } from './prospects-research-csv-import-preview.service';
import {
  prospectsAiResearchApplyConfirmServiceProvider,
  prospectsAiResearchBatchAdmissionServiceProvider,
  prospectsAiResearchOutreachDraftAdmissionServiceProvider,
        prospectsLeadScoreServiceProvider,
        prospectsLifecycleServiceProvider,
        prospectsCrmActivitiesTasksServiceProvider,
  prospectsAiResearchApplyPreviewServiceProvider,
  prospectsAiResearchReviewServiceProvider,
  prospectsResearchCsvExportServiceProvider,
  prospectsResearchCsvImportBatchServiceProvider,
  prospectsResearchCsvImportConfirmServiceProvider,
} from './prospects-research-csv-template.testing.stub';
import { ProspectsResearchCsvTemplateService } from './prospects-research-csv-template.service';
import { ProspectsController } from './prospects.controller';
import { ProspectsService } from './prospects.service';

const REPO_ROOT = join(__dirname, '../../../..');

function fixtureExample(name: string): Buffer {
  return readFileSync(join(REPO_ROOT, PRS_RESEARCH_CSV_EXAMPLES_FIXTURE_RELATIVE, name));
}

describe('ProspectsController — research CSV import preview HTTP security', () => {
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
        ProspectsResearchCsvParseService,
        ProspectsResearchCsvImportPreviewService,
        prospectsResearchCsvExportServiceProvider,
        prospectsResearchCsvImportBatchServiceProvider,
        prospectsResearchCsvImportConfirmServiceProvider,
        prospectsAiResearchReviewServiceProvider,
        prospectsAiResearchApplyPreviewServiceProvider,
        prospectsAiResearchApplyConfirmServiceProvider,
  prospectsAiResearchBatchAdmissionServiceProvider,
  prospectsAiResearchOutreachDraftAdmissionServiceProvider,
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

  it('allows delegate with MASTER_PROSPECTS_IMPORT on POST import/preview (multipart)', async () => {
    platformPermissions.hasActiveGrant.mockImplementation(
      async (_userId: string, key: PlatformPermissionKey) =>
        key === PlatformPermissionKey.MASTER_PROSPECTS_IMPORT,
    );
    const app = await createApp();
    try {
      const res = await request(app.getHttpServer())
        .post('/api/v1/admin/prospects/import/preview')
        .set('x-test-user', JSON.stringify(importUser))
        .attach('file', fixtureExample('research-row-valid.v1.csv'), 'research-row-valid.v1.csv')
        .expect(201);
      expect(res.headers['x-synqdrive-contract-version']).toBe(PRS_RESEARCH_CSV_CONTRACT_VERSION);
      expect(res.body.previewId).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
      );
      expect(res.body.revisionToken).toMatch(/^[0-9a-f]{64}$/);
      expect(res.body.summary.totalRows).toBe(1);
      expect(res.body.summary.validRows).toBe(1);
      expect(res.body.rows[0].normalized.company_name).toBe('Beispiel Autovermietung GmbH');
    } finally {
      await app.close();
    }
  });

  it('returns 400 when multipart file is omitted', async () => {
    platformPermissions.hasActiveGrant.mockImplementation(
      async (_userId: string, key: PlatformPermissionKey) =>
        key === PlatformPermissionKey.MASTER_PROSPECTS_IMPORT,
    );
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .post('/api/v1/admin/prospects/import/preview')
        .set('x-test-user', JSON.stringify(importUser))
        .expect(400);
    } finally {
      await app.close();
    }
  });

  it('denies delegate with only READ permission on POST import/preview', async () => {
    platformPermissions.hasActiveGrant.mockImplementation(
      async (_userId: string, key: PlatformPermissionKey) =>
        key === PlatformPermissionKey.MASTER_PROSPECTS_READ,
    );
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .post('/api/v1/admin/prospects/import/preview')
        .set(
          'x-test-user',
          JSON.stringify({
            id: 'delegate-read',
            platformRole: UserPlatformRole.USER,
            platformPermissions: [PLATFORM_PERMISSION_JWT_VALUES.MASTER_PROSPECTS_READ],
          }),
        )
        .attach('file', fixtureExample('research-row-valid.v1.csv'), 'row.csv')
        .expect(403);
    } finally {
      await app.close();
    }
  });
});
