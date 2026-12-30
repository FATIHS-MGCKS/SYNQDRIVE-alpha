import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ConflictException } from '@nestjs/common';
import { PRS_RESEARCH_CSV_EXAMPLES_FIXTURE_RELATIVE } from './prospects-research-csv-template.constants';
import { ProspectsResearchCsvImportConfirmService } from './prospects-research-csv-import-confirm.service';
import { prospectGeocodeJobProducerTestingStub } from './geocode/prospect-geocode-job.producer.testing.stub';
import { ProspectLeadScoreService } from './lead-score/prospect-lead-score.service';
import { prospectLeadScoreServiceTestingStub } from './lead-score/prospect-lead-score.service.testing.stub';
import { ProspectsResearchCsvImportPreviewService } from './prospects-research-csv-import-preview.service';
import { ProspectsResearchCsvParseService } from './prospects-research-csv-parse.service';
import { ProspectsResearchCsvTemplateService } from './prospects-research-csv-template.service';
import { ProspectsEntityResolutionService } from './prospects-entity-resolution.service';
import { buildResearchCsvAdmissionPlan } from './prospects-research-csv-import-canonical';
import { ProspectsResearchCsvImportBatchService } from './prospects-research-csv-import-batch.service';
import type { ProspectsResearchCsvImportConfirmResponse } from './prospects-research-csv-import-confirm.types';

const REPO_ROOT = join(__dirname, '../../../..');

function fixtureExample(name: string): string {
  return readFileSync(
    join(REPO_ROOT, PRS_RESEARCH_CSV_EXAMPLES_FIXTURE_RELATIVE, name),
    'utf8',
  );
}

describe('ProspectsResearchCsvImportConfirmService', () => {
  const previewService = new ProspectsResearchCsvImportPreviewService(
    new ProspectsResearchCsvParseService(new ProspectsResearchCsvTemplateService()),
  );
  const entityResolution = new ProspectsEntityResolutionService();

  const batchesByIdempotencyKey = new Map<string, Record<string, unknown>>();
  let batchSeq = 0;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const prisma: any = {
    prospect: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    prospectCompanyIdentity: {
      findMany: jest.fn().mockResolvedValue([]),
      upsert: jest.fn(),
    },
    prospectLocation: { findFirst: jest.fn(), create: jest.fn(), update: jest.fn() },
    prospectContact: { findFirst: jest.fn(), create: jest.fn(), update: jest.fn() },
    prospectDigitalPresence: { upsert: jest.fn() },
    prospectFleetProfile: { upsert: jest.fn() },
    prospectResearchSnapshot: {
      aggregate: jest.fn().mockResolvedValue({ _max: { sequenceNumber: 0 } }),
      create: jest.fn().mockResolvedValue({ id: 'snap-1' }),
      updateMany: jest.fn(),
    },
    prospectImportBatch: {
      findUnique: jest.fn(async ({ where }: { where: { idempotencyKey: string } }) =>
        batchesByIdempotencyKey.get(where.idempotencyKey) ?? null,
      ),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const id = `batch-${++batchSeq}`;
        const row = { id, ...data, confirmResponse: null, status: 'PROCESSING' };
        batchesByIdempotencyKey.set(data.idempotencyKey as string, row);
        return { id };
      }),
      update: jest.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        for (const row of batchesByIdempotencyKey.values()) {
          if (row.id === where.id) {
            Object.assign(row, data);
            return row;
          }
        }
        return null;
      }),
    },
    prospectImportRow: { createMany: jest.fn().mockResolvedValue({ count: 0 }) },
    $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn(prisma)),
  };

  let service: ProspectsResearchCsvImportConfirmService;

  beforeEach(() => {
    jest.clearAllMocks();
    batchesByIdempotencyKey.clear();
    batchSeq = 0;
    const batchService = new ProspectsResearchCsvImportBatchService(
      prisma as unknown as import('@shared/database/prisma.service').PrismaService,
    );
    service = new ProspectsResearchCsvImportConfirmService(
      prisma as unknown as import('@shared/database/prisma.service').PrismaService,
      previewService,
      entityResolution,
      batchService,
      prospectGeocodeJobProducerTestingStub as never,
      prospectLeadScoreServiceTestingStub() as never,
    );
  });

  it('rejects stale preview with IMPORT_STALE_PREVIEW', async () => {
    await expect(
      service.confirm(
        { previewId: '00000000-0000-4000-8000-000000000099', revisionToken: 'a'.repeat(64) },
        'idem-1',
      ),
    ).rejects.toMatchObject({
      response: { code: 'IMPORT_STALE_PREVIEW' },
    });
  });

  it('rejects revision token mismatch', async () => {
    const preview = previewService.previewUtf8(
      'external_research_namespace,external_research_id,export_record_ref,company_name,brand_name,business_type,business_category,contact_name,email,phone,street,postal_code,city,state_region,country,website_url,instagram_url,facebook_url,fleet_count_exact,fleet_count_estimate,fleet_count_lower_bound,fleet_count_upper_bound,fleet_count_range_verbatim,vehicle_classes_count,classified_ads_count,advertised_vehicles_count,fleet_evidence_confidence,fleet_observation_verbatim,website_exists,website_operational_status,website_observation_verbatim,booking_capability_observed,booking_accessibility,booking_verification_status,booking_observation_verbatim,external_booking_platform,booking_system,synqdrive_potential_band,synqdrive_potential_verbatim,qualification_requirement,compliance_restriction_notes,research_notes,source_url_1,source_url_2,source_url_3,researched_at\nsynqdrive.test,ROW-1,prs-exp-test-1,Acme GmbH,Acme,RENTAL,,,,,+4930123456789,,,Berlin,,DE,https://acme.example,,,,,10,,,,,ESTIMATED,,yes,ACCESSIBLE,,unknown,UNKNOWN,NOT_VERIFIED,,,,MEDIUM,,NONE,,,,,2026-12-01',
    );

    await expect(
      service.confirm(
        { previewId: preview.previewId, revisionToken: 'b'.repeat(64) },
        'idem-2',
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('replays identical response for same idempotency key', async () => {
    const preview = previewService.previewUtf8(fixtureExample('research-row-valid.v1.csv'));
    expect(preview.summary.validRows).toBe(1);

    prisma.prospect.findFirst.mockResolvedValue(null);
    prisma.prospect.create.mockResolvedValue({ id: 'prospect-new-1' });

    const body = { previewId: preview.previewId, revisionToken: preview.revisionToken };
    const first = await service.confirm(body, 'idem-replay');
    const second = await service.confirm(body, 'idem-replay');

    expect(second).toEqual(first);
    expect(prisma.prospect.create).toHaveBeenCalledTimes(1);
  });

  it('admits update when E.164 phone + legal name match stored company identity', async () => {
    const preview = previewService.previewUtf8(fixtureExample('research-row-valid.v1.csv'));
    const row = preview.rows[0]!;
    const plan = buildResearchCsvAdmissionPlan(row.normalized);
    expect(plan.companyIdentity.phoneNormalized).toBe('+4930123456789');

    const existingId = 'existing-prospect-phone-match';

    prisma.prospect.findFirst.mockImplementation(async (args: { where?: Record<string, unknown> }) => {
      const where = args?.where ?? {};
      if (where.exportRecordRef || where.externalResearchNamespace) return null;
      if (where.id === existingId) return { id: existingId };
      return null;
    });

    prisma.prospectCompanyIdentity.findMany.mockResolvedValue([
      {
        prospectId: existingId,
        legalNameNormalized: plan.companyIdentity.legalNameNormalized,
        domainNormalized: plan.companyIdentity.domainNormalized,
        phoneNormalized: plan.companyIdentity.phoneNormalized,
        vatIdNormalized: plan.companyIdentity.vatIdNormalized,
      },
    ]);

    const result = await service.confirm(
      { previewId: preview.previewId, revisionToken: preview.revisionToken },
      'idem-phone-match',
    );

    expect(result.rows[0]?.code).toBe('ADMITTED_UPDATE');
    expect(result.rows[0]?.prospectId).toBe(existingId);
    expect(prisma.prospect.create).not.toHaveBeenCalled();
    expect(prisma.prospect.update).toHaveBeenCalled();
  });

  it('does not double-admit when the confirm transaction aborts before commit', async () => {
    const preview = previewService.previewUtf8(fixtureExample('research-row-valid.v1.csv'));
    prisma.prospect.findFirst.mockResolvedValue(null);
    prisma.prospect.create.mockResolvedValue({ id: 'prospect-new-1' });

    const body = { previewId: preview.previewId, revisionToken: preview.revisionToken };
    const runTx = async (fn: (tx: unknown) => Promise<unknown>) => fn(prisma);
    prisma.$transaction
      .mockImplementationOnce(async () => {
        throw new Error('commit-batch-failed');
      })
      .mockImplementation(runTx);

    await expect(service.confirm(body, 'idem-tx-abort')).rejects.toThrow('commit-batch-failed');
    expect(batchesByIdempotencyKey.size).toBe(0);

    prisma.prospect.findFirst.mockResolvedValue(null);
    prisma.prospect.create.mockResolvedValue({ id: 'prospect-new-1' });
    const ok = await service.confirm(body, 'idem-tx-abort');
    expect(ok.summary.admitted).toBe(1);
    expect(prisma.prospect.create).toHaveBeenCalledTimes(1);
  });

  it('replays stored response for COMMITTED batch without re-running admission', async () => {
    const stored: ProspectsResearchCsvImportConfirmResponse = {
      batchId: 'batch-committed-1',
      previewId: 'preview-x',
      revisionToken: 'rev-x',
      idempotencyKey: 'idem-stored',
      summary: { admitted: 1, skipped: 0, errors: 0, total: 1 },
      rows: [
        {
          rowNumber: 1,
          status: 'success',
          code: 'ADMITTED_CREATE',
          prospectId: 'prospect-stored',
        },
      ],
    };
    batchesByIdempotencyKey.set('idem-stored', {
      id: stored.batchId,
      idempotencyKey: 'idem-stored',
      status: 'COMMITTED',
      confirmResponse: stored,
    });

    const replay = await service.confirm(
      { previewId: 'unused', revisionToken: 'unused' },
      'idem-stored',
    );
    expect(replay).toEqual(stored);
    expect(prisma.prospect.create).not.toHaveBeenCalled();
  });
});