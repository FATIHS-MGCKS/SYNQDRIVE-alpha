/**
 * PRS-U-P7-001 — conversion saga + concurrent create guard (disposable PostgreSQL).
 *
 * PRS_P3_ADMIN_POSTGRES_INTEGRATION=1 \
 * DATABASE_URL=postgresql://synqdrive:synqdrive@127.0.0.1:5432/prs_p3_u010_local?schema=public \
 * npx jest prospect-conversion.postgres.integration --runInBand
 */
import { Test } from '@nestjs/testing';
import { BusinessType, PrismaClient, ProspectStatus } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import {
  assertProspectsDisposablePg,
  isProspectsP3PostgresIntegrationEnabled,
} from '../testing/prospects-disposable-pg.helper';
import {
  PROSPECT_CONVERSION_ORGANIZATIONS_PORT,
  type ProspectConversionOrganizationsPort,
} from './prospect-conversion-organizations.port';
import { ProspectConversionSagaService } from './prospect-conversion-saga.service';

const describePg = isProspectsP3PostgresIntegrationEnabled() ? describe : describe.skip;

describePg('ProspectConversionSagaService — concurrency (disposable PostgreSQL)', () => {
  jest.setTimeout(120_000);

  let prisma: PrismaClient;
  let service: ProspectConversionSagaService;
  let orgPort: ProspectConversionOrganizationsPort;
  let createInvocations = 0;

  const prospectIds: string[] = [];
  const orgIds: string[] = [];

  beforeAll(async () => {
    assertProspectsDisposablePg();
    prisma = new PrismaClient();
    await prisma.$connect();

    orgPort = {
      duplicateCheck: jest.fn().mockResolvedValue({
        outcome: 'NO_MATCH',
        checkId: 'pg-dup',
        normalized: {
          legalNameNormalized: 'parallel-test',
          domainNormalized: null,
          phoneE164Normalized: null,
          vatIdNormalized: 'DEPARALLEL001',
          taxIdNormalized: null,
          addressNormalized: null,
        },
        candidates: [],
      }),
      createWithAdmin: jest.fn().mockImplementation(async () => {
        createInvocations += 1;
        await new Promise((resolve) => setTimeout(resolve, 250));
        const org = await prisma.organization.create({
          data: {
            companyName: `Parallel Org ${Date.now()}-${createInvocations}`,
            businessType: 'RENTAL',
            vatId: `DEPARALLEL${createInvocations}`,
          },
        });
        orgIds.push(org.id);
        return { organization: { id: org.id } };
      }),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        ProspectConversionSagaService,
        { provide: PrismaService, useValue: prisma },
        { provide: PROSPECT_CONVERSION_ORGANIZATIONS_PORT, useValue: orgPort },
      ],
    }).compile();
    service = moduleRef.get(ProspectConversionSagaService);
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  afterEach(async () => {
    createInvocations = 0;
    if (prospectIds.length) {
      await prisma.prospectConversionAttempt.deleteMany({
        where: { prospectId: { in: prospectIds } },
      });
      await prisma.prospect.deleteMany({ where: { id: { in: prospectIds } } });
    }
    if (orgIds.length) {
      await prisma.organization.deleteMany({ where: { id: { in: orgIds.splice(0) } } });
    }
  });

  it('prevents duplicate organization create under parallel conversion requests', async () => {
    const ts = Date.now();
    const prospect = await prisma.prospect.create({
      data: {
        companyName: `PG Conversion ${ts}`,
        businessType: BusinessType.RENTAL,
        status: ProspectStatus.QUALIFIED,
        companyIdentity: {
          create: {
            vatIdNormalized: 'DEPARALLEL001',
            legalNameNormalized: 'parallel-test',
          },
        },
      },
    });
    prospectIds.push(prospect.id);

    const run = async (idempotencyKey: string) => {
      const steps = await service.runSteps1Through4({
        prospectId: prospect.id,
        conversionIdempotencyKey: idempotencyKey,
      });
      return service.executeRoutedOrganizationResolution(
        { prospectId: prospect.id, conversionIdempotencyKey: idempotencyKey },
        steps,
      );
    };

    const [first, second] = await Promise.all([run('idem-a'), run('idem-b')]);

    const outcomes = [first, second];
    const created = outcomes.filter((o) => o.kind === 'created');
    const blocked = outcomes.filter((o) => o.kind === 'blocked');
    expect(created).toHaveLength(1);
    expect(blocked).toHaveLength(1);
    expect(createInvocations).toBe(1);
    if (blocked[0]?.kind === 'blocked') {
      expect(blocked[0].reason).toBe('CONVERSION_IN_FLIGHT');
    }
  });
});