/**
 * PRS-U-P4-007 — durable import batch idempotency + history list (disposable PG).
 */
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PrismaService } from '@shared/database/prisma.service';
import { ProspectsResearchCsvParseService } from './prospects-research-csv-parse.service';
import { ProspectsResearchCsvImportPreviewService } from './prospects-research-csv-import-preview.service';
import { ProspectsResearchCsvImportConfirmService } from './prospects-research-csv-import-confirm.service';
import { ProspectsResearchCsvImportBatchService } from './prospects-research-csv-import-batch.service';
import { ProspectsResearchCsvTemplateService } from './prospects-research-csv-template.service';
import { ProspectsEntityResolutionService } from './prospects-entity-resolution.service';
import { prospectGeocodeJobProducerTestingStub } from './geocode/prospect-geocode-job.producer.testing.stub';
import { ProspectLeadScoreService } from './lead-score/prospect-lead-score.service';
import { prospectLeadScoreServiceTestingStub } from './lead-score/prospect-lead-score.service.testing.stub';
import { PRS_RESEARCH_CSV_EXAMPLES_FIXTURE_RELATIVE } from './prospects-research-csv-template.constants';
import {
  assertProspectsDisposablePg,
  isProspectsP3PostgresIntegrationEnabled,
} from './testing/prospects-disposable-pg.helper';

const REPO_ROOT = join(__dirname, '../../../..');

const describePg = isProspectsP3PostgresIntegrationEnabled() ? describe : describe.skip;

describePg('Prospects research CSV import batches (disposable PostgreSQL)', () => {
  jest.setTimeout(120_000);

  let prisma: PrismaClient;
  let confirm: ProspectsResearchCsvImportConfirmService;
  let batches: ProspectsResearchCsvImportBatchService;
  let preview: ProspectsResearchCsvImportPreviewService;
  const prospectIds: string[] = [];
  const batchIds: string[] = [];

  beforeAll(async () => {
    assertProspectsDisposablePg();
    prisma = new PrismaClient();
    await prisma.$connect();
    preview = new ProspectsResearchCsvImportPreviewService(
      new ProspectsResearchCsvParseService(new ProspectsResearchCsvTemplateService()),
    );
    batches = new ProspectsResearchCsvImportBatchService(prisma as unknown as PrismaService);
    confirm = new ProspectsResearchCsvImportConfirmService(
      prisma as unknown as PrismaService,
      preview,
      new ProspectsEntityResolutionService(),
      batches,
      prospectGeocodeJobProducerTestingStub as never,
      prospectLeadScoreServiceTestingStub() as never,
    );
    await Test.createTestingModule({
      providers: [{ provide: PrismaService, useValue: prisma }],
    }).compile();
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  afterEach(async () => {
    for (const batchId of batchIds.splice(0)) {
      await prisma.prospectImportRow.deleteMany({ where: { batchId } });
      await prisma.prospectImportBatch.deleteMany({ where: { id: batchId } });
    }
    for (const prospectId of prospectIds.splice(0)) {
      await prisma.prospectResearchSnapshot.deleteMany({ where: { prospectId } });
      await prisma.prospectCompanyIdentity.deleteMany({ where: { prospectId } });
      await prisma.prospectLocation.deleteMany({ where: { prospectId } });
      await prisma.prospectContact.deleteMany({ where: { prospectId } });
      await prisma.prospectDigitalPresence.deleteMany({ where: { prospectId } });
      await prisma.prospectFleetProfile.deleteMany({ where: { prospectId } });
      await prisma.prospect.deleteMany({ where: { id: prospectId } });
    }
  });

  it('persists batch outcomes and replays confirm for the same Idempotency-Key', async () => {
    const csv = readFileSync(
      join(REPO_ROOT, PRS_RESEARCH_CSV_EXAMPLES_FIXTURE_RELATIVE, 'research-row-valid.v1.csv'),
      'utf8',
    );
    const ts = Date.now();
    const idempotencyKey = `prs-p4-u007-${ts}`;
    const previewResult = preview.previewUtf8(csv);

    const body = {
      previewId: previewResult.previewId,
      revisionToken: previewResult.revisionToken,
    };
    const first = await confirm.confirm(body, idempotencyKey);
    batchIds.push(first.batchId);
    if (first.rows[0]?.prospectId) prospectIds.push(first.rows[0].prospectId);

    const second = await confirm.confirm(body, idempotencyKey);
    expect(second).toEqual(first);
    expect(second.batchId).toBe(first.batchId);

    const storedRows = await prisma.prospectImportRow.count({
      where: { batchId: first.batchId },
    });
    expect(storedRows).toBe(first.summary.total);

    const history = await batches.listBatches({ limit: 10 });
    expect(history.data.some((row) => row.batchId === first.batchId)).toBe(true);
    expect(history.data.find((row) => row.batchId === first.batchId)?.summary.admitted).toBe(
      first.summary.admitted,
    );
  });
});