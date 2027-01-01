/**
 * PRS-U-P7-001 — conversion saga global xact lock + concurrent create guard.
 *
 * Opt-in (not in default `npm test` — no workflow sets this flag per OD-07):
 *   PRS_P3_ADMIN_POSTGRES_INTEGRATION=1 \
 *   DATABASE_URL=postgresql://synqdrive:synqdrive@127.0.0.1:5432/prs_p3_u010_local?schema=public \
 *   npx jest prospect-conversion.postgres.integration --runInBand
 */
import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import { BusinessType, OrganizationStatus, PrismaClient, ProspectStatus } from '@prisma/client';
import { AuditService } from '@modules/activity-log/audit.service';
import { OrganizationsDuplicateCheckService } from '@modules/organizations/organizations-duplicate-check.service';
import { PrismaService } from '@shared/database/prisma.service';
import {
  pgAdvisoryLockKeysFromSeed,
  prospectConversionGlobalOrgCreateLockKey,
} from '@shared/database/pg-advisory-lock.util';
import {
  assertProspectsDisposablePg,
  isProspectsP3PostgresIntegrationEnabled,
} from '../testing/prospects-disposable-pg.helper';
import {
  PROSPECT_CONVERSION_ORGANIZATIONS_PORT,
  type ProspectConversionOrganizationsPort,
} from './prospect-conversion-organizations.port';
import { duplicateCheckForConversionInTransaction } from './prospect-conversion-duplicate-recheck';
import { ProspectConversionSagaService } from './prospect-conversion-saga.service';
import type { ProspectConversionOrganizationCreateHandoff } from './prospect-conversion.types';

const describePg = isProspectsP3PostgresIntegrationEnabled() ? describe : describe.skip;

function pgTestAdminHandoff(): ProspectConversionOrganizationCreateHandoff {
  return {
    adminData: {
      name: 'PRS P7 PG harness admin',
      email: `prs-p7-pg-${randomUUID()}@prs-p3-test.invalid`,
      password: randomUUID(),
    },
  };
}

async function countGrantedGlobalConversionLocks(prisma: PrismaClient): Promise<number> {
  const [k1, k2] = pgAdvisoryLockKeysFromSeed(prospectConversionGlobalOrgCreateLockKey());
  const rows = await prisma.$queryRaw<{ count: bigint }[]>`
    SELECT count(*)::bigint AS count
    FROM pg_locks
    WHERE locktype = 'advisory'
      AND granted = true
      AND classid = (${k1})::int
      AND objid = (${k2})::int
  `;
  return Number(rows[0]?.count ?? 0);
}

describePg('ProspectConversionSagaService — concurrency (disposable PostgreSQL)', () => {
  jest.setTimeout(120_000);

  let prisma: PrismaClient;
  let service: ProspectConversionSagaService;
  let duplicateCheck: OrganizationsDuplicateCheckService;
  let orgPort: ProspectConversionOrganizationsPort;
  let createInvocations = 0;

  const prospectIds: string[] = [];
  const orgIds: string[] = [];
  const sharedVat = 'DEPARALLEL001';
  const sharedLegal = 'parallel-test-legal';
  const sharedDomain = 'divergent-lock.example';
  const sharedWebsite = `https://${sharedDomain}`;

  beforeAll(async () => {
    assertProspectsDisposablePg();
    prisma = new PrismaClient();
    await prisma.$connect();

    const audit = { record: jest.fn().mockResolvedValue(undefined) } as unknown as AuditService;
    duplicateCheck = new OrganizationsDuplicateCheckService(
      prisma as unknown as PrismaService,
      audit,
    );

    orgPort = {
      duplicateCheck: (dto, ctx) => duplicateCheck.check(dto, ctx),
      duplicateCheckInTransaction: (tx, dto, ctx) =>
        duplicateCheckForConversionInTransaction(tx, audit, dto, ctx),
      createWithAdmin: jest.fn().mockImplementation(async (input) => {
        createInvocations += 1;
        await new Promise((resolve) => setTimeout(resolve, 250));
        const org = await prisma.organization.create({
          data: {
            companyName: (input.orgData.companyName as string) ?? `Parallel Org ${createInvocations}`,
            businessType: 'RENTAL',
            status: OrganizationStatus.PENDING,
            vatId: (input.orgData.vatId as string | undefined) ?? undefined,
            legalCompanyName: (input.orgData.legalCompanyName as string | undefined) ?? sharedLegal,
            website: (input.orgData.website as string | undefined) ?? undefined,
            email:
              (input.orgData.email as string | undefined) ??
              `pg-harness-${createInvocations}@prs-p3-test.invalid`,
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
    expect(await countGrantedGlobalConversionLocks(prisma)).toBe(0);
  });

  const runConversion = async (prospectId: string, idempotencyKey: string) => {
    const handoff = pgTestAdminHandoff();
    const steps = await service.runSteps1Through4({
      prospectId,
      conversionIdempotencyKey: idempotencyKey,
    });
    return service.executeRoutedOrganizationResolution(
      {
        prospectId,
        conversionIdempotencyKey: idempotencyKey,
        organizationCreateHandoff: handoff,
      },
      steps,
    );
  };

  it('serializes parallel conversion on the same prospect (one create)', async () => {
    const ts = Date.now();
    const prospect = await prisma.prospect.create({
      data: {
        companyName: `PG Conversion ${ts}`,
        businessType: BusinessType.RENTAL,
        status: ProspectStatus.QUALIFIED,
        companyIdentity: {
          create: {
            vatIdNormalized: sharedVat,
            legalNameNormalized: sharedLegal,
          },
        },
      },
    });
    prospectIds.push(prospect.id);

    const [first, second] = await Promise.all([
      runConversion(prospect.id, 'idem-a'),
      runConversion(prospect.id, 'idem-b'),
    ]);
    expect(await countGrantedGlobalConversionLocks(prisma)).toBe(0);

    const outcomes = [first, second];
    const created = outcomes.filter((o) => o.kind === 'created');
    const linked = outcomes.filter((o) => o.kind === 'linked');
    expect(created.length + linked.length).toBe(2);
    expect(createInvocations).toBe(1);
    expect(created).toHaveLength(1);
    expect(linked).toHaveLength(1);
  });

  it('serializes parallel conversion for two prospects with the same company identity', async () => {
    const ts = Date.now();
    const mkProspect = async (suffix: string) =>
      prisma.prospect.create({
        data: {
          companyName: `PG Dup Co ${ts} ${suffix}`,
          businessType: BusinessType.RENTAL,
          status: ProspectStatus.QUALIFIED,
          companyIdentity: {
            create: {
              vatIdNormalized: sharedVat,
              legalNameNormalized: sharedLegal,
            },
          },
        },
      });

    const [prospectA, prospectB] = await Promise.all([mkProspect('A'), mkProspect('B')]);
    prospectIds.push(prospectA.id, prospectB.id);

    const [first, second] = await Promise.all([
      runConversion(prospectA.id, `idem-a-${ts}`),
      runConversion(prospectB.id, `idem-b-${ts}`),
    ]);
    expect(await countGrantedGlobalConversionLocks(prisma)).toBe(0);

    expect(createInvocations).toBe(1);
    const created = [first, second].filter((o) => o.kind === 'created');
    const linked = [first, second].filter((o) => o.kind === 'linked');
    expect(created).toHaveLength(1);
    expect(linked).toHaveLength(1);
  });

  it('serializes VAT vs legal-only identity paths (divergent per-seed keys, global lock)', async () => {
    const ts = Date.now();
    const legalOnly = await prisma.prospect.create({
      data: {
        companyName: `PG Legal Only ${ts}`,
        businessType: BusinessType.RENTAL,
        status: ProspectStatus.QUALIFIED,
        website: sharedWebsite,
        companyIdentity: {
          create: {
            legalNameNormalized: sharedLegal,
            domainNormalized: sharedDomain,
          },
        },
      },
    });
    const withVat = await prisma.prospect.create({
      data: {
        companyName: `PG With VAT ${ts}`,
        businessType: BusinessType.RENTAL,
        status: ProspectStatus.QUALIFIED,
        website: sharedWebsite,
        companyIdentity: {
          create: {
            vatIdNormalized: sharedVat,
            legalNameNormalized: sharedLegal,
            domainNormalized: sharedDomain,
          },
        },
      },
    });
    prospectIds.push(legalOnly.id, withVat.id);

    const [a, b] = await Promise.all([
      runConversion(legalOnly.id, `idem-legal-${ts}`),
      runConversion(withVat.id, `idem-vat-${ts}`),
    ]);
    expect(await countGrantedGlobalConversionLocks(prisma)).toBe(0);

    expect(createInvocations).toBe(1);
    expect([a, b].filter((o) => o.kind === 'created')).toHaveLength(1);
    expect([a, b].filter((o) => o.kind === 'linked')).toHaveLength(1);
  });
});