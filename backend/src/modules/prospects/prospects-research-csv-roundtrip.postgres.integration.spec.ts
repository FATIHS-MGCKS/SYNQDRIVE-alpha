/**
 * PRS-U-P4-008 — research CSV import → export → re-import round-trip (disposable PG).
 * Closes PRS-DV-002 engineering acceptance (opt-in; skipped without loopback `prs_p3_*` DB).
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
import { ProspectsResearchCsvExportService } from './prospects-research-csv-export.service';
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

/** Fields admitted on research CSV round-trip per FIELD_MAPPING_MATRIX (v1.1 export family). */
const ROUND_TRIP_ASSERT_KEYS = [
  'external_research_namespace',
  'external_research_id',
  'export_record_ref',
  'company_name',
  'brand_name',
  'business_type',
  'business_category',
  'contact_name',
  'email',
  'phone',
  'street',
  'postal_code',
  'city',
  'state_region',
  'country',
  'website_url',
  'synqdrive_potential_band',
  'research_notes',
  'source_url_1',
  'researched_at',
] as const;

function fixtureExample(name: string): string {
  return readFileSync(
    join(REPO_ROOT, PRS_RESEARCH_CSV_EXAMPLES_FIXTURE_RELATIVE, name),
    'utf8',
  );
}

function buildUniqueSeedCsv(uniqueSuffix: string): string {
  return fixtureExample('research-row-valid.v1.csv')
    .replaceAll('SYNTH-DE-001', `SYNTH-P4U008-${uniqueSuffix}`)
    .replaceAll(
      'Beispiel Autovermietung GmbH',
      `P4U008 Roundtrip ${uniqueSuffix} GmbH`,
    );
}

function pickNormalizedFields(
  normalized: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of ROUND_TRIP_ASSERT_KEYS) {
    out[key] = normalized[key] ?? null;
  }
  return out;
}

function findExportedRowCsv(
  exportUtf8: string,
  externalResearchId: string,
  parse: ProspectsResearchCsvParseService,
): { headerLine: string; dataLine: string; normalized: Record<string, unknown> } {
  const parsed = parse.parseUtf8(exportUtf8);
  expect(parsed.header.errors).toHaveLength(0);
  const match = parsed.rows.find(
    (row) => row.normalized.external_research_id === externalResearchId,
  );
  if (!match) {
    throw new Error(`export missing row external_research_id=${externalResearchId}`);
  }
  const lines = exportUtf8.replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/);
  const headerLine = lines[0] ?? '';
  const dataLine = lines[match.rowNumber] ?? '';
  return { headerLine, dataLine, normalized: match.normalized };
}

const describePg = isProspectsP3PostgresIntegrationEnabled() ? describe : describe.skip;

describePg('Prospects research CSV round-trip (disposable PostgreSQL)', () => {
  jest.setTimeout(180_000);

  let prisma: PrismaClient;
  let preview: ProspectsResearchCsvImportPreviewService;
  let confirm: ProspectsResearchCsvImportConfirmService;
  let exportSvc: ProspectsResearchCsvExportService;
  let parse: ProspectsResearchCsvParseService;
  const prospectIds: string[] = [];
  const batchIds: string[] = [];

  beforeAll(async () => {
    assertProspectsDisposablePg();
    prisma = new PrismaClient();
    await prisma.$connect();
    const template = new ProspectsResearchCsvTemplateService();
    parse = new ProspectsResearchCsvParseService(template);
    preview = new ProspectsResearchCsvImportPreviewService(parse);
    const batches = new ProspectsResearchCsvImportBatchService(prisma as unknown as PrismaService);
    confirm = new ProspectsResearchCsvImportConfirmService(
      prisma as unknown as PrismaService,
      preview,
      new ProspectsEntityResolutionService(),
      batches,
      prospectGeocodeJobProducerTestingStub as never,
      prospectLeadScoreServiceTestingStub() as never,
    );
    exportSvc = new ProspectsResearchCsvExportService(
      prisma as unknown as PrismaService,
      template,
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

  it('imports seed CSV, exports research file, re-imports without losing admitted fields or export_record_ref', async () => {
    const suffix = `${Date.now()}`;
    const externalResearchId = `SYNTH-P4U008-${suffix}`;
    const seedCsv = buildUniqueSeedCsv(suffix);
    const seedParse = parse.parseUtf8(seedCsv);
    expect(seedParse.rows).toHaveLength(1);
    expect(seedParse.rows[0]?.valid).toBe(true);
    const seedNormalized = seedParse.rows[0]!.normalized;

    const previewResult = preview.previewUtf8(seedCsv);
    expect(previewResult.summary.validRows).toBeGreaterThanOrEqual(1);

    const firstConfirm = await confirm.confirm(
      {
        previewId: previewResult.previewId,
        revisionToken: previewResult.revisionToken,
      },
      `prs-p4-u008-import-${suffix}`,
    );
    batchIds.push(firstConfirm.batchId);
    const firstRow = firstConfirm.rows[0];
    expect(firstRow?.code).toBe('ADMITTED_CREATE');
    const prospectId = firstRow?.prospectId;
    expect(prospectId).toBeTruthy();
    prospectIds.push(prospectId!);

    const stored = await prisma.prospect.findUnique({
      where: { id: prospectId! },
      select: { exportRecordRef: true },
    });
    const exportRefAfterImport =
      stored?.exportRecordRef ?? (seedNormalized.export_record_ref as string);
    expect(exportRefAfterImport).toBeTruthy();

    const exportBytes = await exportSvc.getResearchExportUtf8Bytes();
    const exportUtf8 = exportBytes.toString('utf8');
    const exported = findExportedRowCsv(exportUtf8, externalResearchId, parse);
    expect(exported.normalized.export_record_ref).toBe(exportRefAfterImport);

    const exportedSubset = pickNormalizedFields(exported.normalized);
    const seedSubset = pickNormalizedFields(seedNormalized);
    expect(exportedSubset).toEqual(seedSubset);

    const reimportCsv = `${exported.headerLine}\n${exported.dataLine}\n`;
    const rePreview = preview.previewUtf8(reimportCsv);
    const reConfirm = await confirm.confirm(
      {
        previewId: rePreview.previewId,
        revisionToken: rePreview.revisionToken,
      },
      `prs-p4-u008-reimport-${suffix}`,
    );
    batchIds.push(reConfirm.batchId);
    expect(reConfirm.rows[0]?.code).toBe('ADMITTED_UPDATE');
    expect(reConfirm.rows[0]?.prospectId).toBe(prospectId);

    const afterReimport = await prisma.prospect.findUnique({
      where: { id: prospectId! },
      select: { exportRecordRef: true },
    });
    expect(afterReimport?.exportRecordRef).toBe(exportRefAfterImport);
  });
});