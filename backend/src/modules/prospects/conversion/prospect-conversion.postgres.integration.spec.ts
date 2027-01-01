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
import { ModuleRef } from '@nestjs/core';
import { OrganizationsService } from '@modules/organizations/organizations.service';
import { duplicateCheckForConversionInTransaction } from './prospect-conversion-duplicate-recheck';
import { ProspectConversionOrganizationsAdapter } from './prospect-conversion-organizations.adapter';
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

function optionalCreateString(value: unknown): string | undefined {
  if (value == null) return undefined;
  const trimmed = String(value).trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function buildRealOrganizationsConversionHarness(
  prisma: PrismaClient,
  duplicateCheck: OrganizationsDuplicateCheckService,
  orgIds: string[],
) {
  const audit = { record: jest.fn().mockResolvedValue(undefined) } as unknown as AuditService;
  const organizationsService = new OrganizationsService(
    prisma as unknown as PrismaService,
    audit,
    {
      ensureDefaultRoles: jest.fn().mockResolvedValue(undefined),
      assertOrganizationSystemRolesProvisioned: jest.fn().mockResolvedValue(undefined),
    } as never,
    { aggregateDerivedFleetStatusCounts: jest.fn().mockResolvedValue({}) } as never,
    { get: () => null } as unknown as ModuleRef,
  );
  const adapter = new ProspectConversionOrganizationsAdapter(
    duplicateCheck,
    organizationsService,
    audit,
  );
  let realCreates = 0;
  const port: ProspectConversionOrganizationsPort = {
    duplicateCheck: (dto, ctx) => adapter.duplicateCheck(dto, ctx),
    duplicateCheckInTransaction: (tx, dto, ctx) =>
      adapter.duplicateCheckInTransaction(tx, dto, ctx),
    createWithAdmin: async (input, ctx) => {
      realCreates += 1;
      const result = await adapter.createWithAdmin(input, ctx);
      orgIds.push(result.organization.id);
      return result;
    },
  };
  const saga = new ProspectConversionSagaService(prisma as unknown as PrismaService, port);
  return {
    saga,
    port,
    adapter,
    get realCreates() {
      return realCreates;
    },
    set realCreates(v: number) {
      realCreates = v;
    },
  };
}

/** Mirrors OrganizationsService.buildOrganizationCreateInput on main (post #2963). */
async function createOrganizationLikeBuildOrganizationCreateInput(
  prisma: PrismaClient,
  orgData: Record<string, unknown>,
  invocation: number,
): Promise<{ id: string }> {
  await new Promise((resolve) => setTimeout(resolve, 250));
  return prisma.organization.create({
    data: {
      companyName: String(orgData.companyName ?? `Parallel Org ${invocation}`),
      businessType: (orgData.businessType as BusinessType) ?? BusinessType.RENTAL,
      status: OrganizationStatus.PENDING,
      email:
        orgData.email != null && String(orgData.email).trim()
          ? String(orgData.email)
          : `pg-harness-${invocation}@prs-p3-test.invalid`,
      phone: orgData.phone ? String(orgData.phone) : undefined,
      website: orgData.website ? String(orgData.website) : undefined,
      address: orgData.address ? String(orgData.address) : undefined,
      city: orgData.city ? String(orgData.city) : undefined,
      country: orgData.country ? String(orgData.country) : undefined,
      legalCompanyName: optionalCreateString(orgData.legalCompanyName),
      vatId: optionalCreateString(orgData.vatId),
      zip: optionalCreateString(orgData.zip),
    },
  });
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
        const org = await createOrganizationLikeBuildOrganizationCreateInput(
          prisma,
          input.orgData as Record<string, unknown>,
          createInvocations,
        );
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
      const ids = orgIds.splice(0);
      await prisma.organizationMembership.deleteMany({ where: { organizationId: { in: ids } } });
      await prisma.organization.deleteMany({ where: { id: { in: ids } } });
    }
    await prisma.user.deleteMany({
      where: { email: { endsWith: '@prs-p3-test.invalid' } },
    });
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
        email: `pg-same-prospect-${ts}@prs-p3-test.invalid`,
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
          email: `pg-dup-${ts}-${suffix}@prs-p3-test.invalid`,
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
        email: `pg-legal-only-${ts}@prs-p3-test.invalid`,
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
        email: `pg-with-vat-${ts}@prs-p3-test.invalid`,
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

  it('real OrganizationsService port: persists vatId, legalCompanyName, zip on create (producer #2963)', async () => {
    const harness = buildRealOrganizationsConversionHarness(prisma, duplicateCheck, orgIds);
    const ts = Date.now();
    const vat = `DEZIP${ts}`;
    const legal = `legal-zip-${ts}`;
    const zip = `80${String(ts).slice(-3)}`.padStart(5, '0');
    const prospect = await prisma.prospect.create({
      data: {
        companyName: `PG Real Identity ${ts}`,
        businessType: BusinessType.RENTAL,
        status: ProspectStatus.QUALIFIED,
        email: `pg-real-id-${ts}@prs-p3-test.invalid`,
        companyIdentity: {
          create: {
            vatIdNormalized: vat,
            legalNameNormalized: legal,
          },
        },
        locations: {
          create: {
            isPrimary: true,
            postalCode: zip,
            city: 'München',
            country: 'DE',
          },
        },
      },
    });
    prospectIds.push(prospect.id);
    const idempotencyKey = `idem-real-id-${ts}`;

    const steps = await harness.saga.runSteps1Through4({
      prospectId: prospect.id,
      conversionIdempotencyKey: idempotencyKey,
    });
    const result = await harness.saga.executeRoutedOrganizationResolution(
      {
        prospectId: prospect.id,
        conversionIdempotencyKey: idempotencyKey,
        organizationCreateHandoff: pgTestAdminHandoff(),
      },
      steps,
    );
    expect(result.kind).toBe('created');
    expect(harness.realCreates).toBe(1);
    if (result.kind === 'created') {
      const row = await prisma.organization.findUnique({ where: { id: result.organizationId } });
      expect(row?.vatId).toBe(vat);
      expect(row?.legalCompanyName).toBe(legal);
      expect(row?.zip).toBe(zip);
      expect(row?.status).toBe(OrganizationStatus.PENDING);
    }
  });

  it('rolls back saga transaction when createWithAdmin fails (no succeeded attempt)', async () => {
    const ts = Date.now();
    const prospect = await prisma.prospect.create({
      data: {
        companyName: `PG Rollback ${ts}`,
        businessType: BusinessType.RENTAL,
        status: ProspectStatus.QUALIFIED,
        email: `pg-rollback-${ts}@prs-p3-test.invalid`,
        companyIdentity: {
          create: { vatIdNormalized: `DERB${ts}`, legalNameNormalized: `legal-rb-${ts}` },
        },
      },
    });
    prospectIds.push(prospect.id);

    const handoff = pgTestAdminHandoff();
    const steps = await service.runSteps1Through4({
      prospectId: prospect.id,
      conversionIdempotencyKey: `idem-rb-${ts}`,
    });
    const failingPort: ProspectConversionOrganizationsPort = {
      ...orgPort,
      createWithAdmin: jest.fn().mockRejectedValue(new Error('PG harness create failure')),
    };
    const failingSaga = new ProspectConversionSagaService(
      prisma as unknown as PrismaService,
      failingPort,
    );

    await expect(
      failingSaga.executeRoutedOrganizationResolution(
        {
          prospectId: prospect.id,
          conversionIdempotencyKey: `idem-rb-${ts}`,
          organizationCreateHandoff: handoff,
        },
        steps,
      ),
    ).rejects.toThrow('PG harness create failure');

    const attempt = await prisma.prospectConversionAttempt.findFirst({
      where: { prospectId: prospect.id, idempotencyKey: `idem-rb-${ts}` },
    });
    expect(attempt?.status).not.toBe('SUCCEEDED');
    expect(createInvocations).toBe(0);
  });

  it('retry same conversionIdempotencyKey after SUCCEEDED: no second org create', async () => {
    const harness = buildRealOrganizationsConversionHarness(prisma, duplicateCheck, orgIds);
    const ts = Date.now();
    const vat = `DERETRY${ts}`;
    const prospect = await prisma.prospect.create({
      data: {
        companyName: `PG Retry Success ${ts}`,
        businessType: BusinessType.RENTAL,
        status: ProspectStatus.QUALIFIED,
        email: `pg-retry-ok-${ts}@prs-p3-test.invalid`,
        companyIdentity: {
          create: { vatIdNormalized: vat, legalNameNormalized: `retry-legal-${ts}` },
        },
      },
    });
    prospectIds.push(prospect.id);
    const idempotencyKey = `idem-retry-ok-${ts}`;

    const runFull = async () => {
      const steps = await harness.saga.runSteps1Through4({
        prospectId: prospect.id,
        conversionIdempotencyKey: idempotencyKey,
      });
      return harness.saga.executeRoutedOrganizationResolution(
        {
          prospectId: prospect.id,
          conversionIdempotencyKey: idempotencyKey,
          organizationCreateHandoff: pgTestAdminHandoff(),
        },
        steps,
      );
    };

    const first = await runFull();
    expect(first.kind).toBe('created');
    const orgCountAfterFirst = await prisma.organization.count({
      where: { vatId: vat },
    });
    expect(harness.realCreates).toBe(1);

    const attemptAfterFirst = await prisma.prospectConversionAttempt.findFirst({
      where: { idempotencyKey },
    });
    expect(attemptAfterFirst?.status).toBe('SUCCEEDED');

    const second = await runFull();
    expect(second.kind).toBe('linked');
    if (first.kind === 'created' && second.kind === 'linked') {
      expect(second.organizationId).toBe(first.organizationId);
    }
    expect(harness.realCreates).toBe(1);
    expect(await prisma.organization.count({ where: { vatId: vat } })).toBe(orgCountAfterFirst);

    const attempts = await prisma.prospectConversionAttempt.findMany({
      where: { idempotencyKey },
    });
    expect(attempts).toHaveLength(1);
    // Observed: idempotent re-run short-circuits to LINK_EXISTING; execute sets LINK_PENDING (not SUCCEEDED).
    expect(attempts[0]?.status).toBe('LINK_PENDING');
    expect(attempts[0]?.organizationId).toBe(
      first.kind === 'created' ? first.organizationId : undefined,
    );
  });

  it('retry same conversionIdempotencyKey after createWithAdmin failure: one org on eventual success', async () => {
    const ts = Date.now();
    const vat = `DEFAILRT${ts}`;
    const prospect = await prisma.prospect.create({
      data: {
        companyName: `PG Retry Fail ${ts}`,
        businessType: BusinessType.RENTAL,
        status: ProspectStatus.QUALIFIED,
        email: `pg-retry-fail-${ts}@prs-p3-test.invalid`,
        companyIdentity: {
          create: { vatIdNormalized: vat, legalNameNormalized: `retry-fail-legal-${ts}` },
        },
      },
    });
    prospectIds.push(prospect.id);
    const idempotencyKey = `idem-retry-fail-${ts}`;
    const handoff = pgTestAdminHandoff();

    const steps1 = await service.runSteps1Through4({
      prospectId: prospect.id,
      conversionIdempotencyKey: idempotencyKey,
    });
    const failingSaga = new ProspectConversionSagaService(prisma as unknown as PrismaService, {
      ...orgPort,
      createWithAdmin: jest.fn().mockRejectedValue(new Error('PG harness create failure')),
    });
    await expect(
      failingSaga.executeRoutedOrganizationResolution(
        { prospectId: prospect.id, conversionIdempotencyKey: idempotencyKey, organizationCreateHandoff: handoff },
        steps1,
      ),
    ).rejects.toThrow('PG harness create failure');

    expect(await prisma.organization.count({ where: { vatId: vat } })).toBe(0);
    const attemptAfterFail = await prisma.prospectConversionAttempt.findFirst({
      where: { idempotencyKey },
    });
    expect(attemptAfterFail?.status).not.toBe('SUCCEEDED');

    createInvocations = 0;
    const steps2 = await service.runSteps1Through4({
      prospectId: prospect.id,
      conversionIdempotencyKey: idempotencyKey,
    });
    const result = await service.executeRoutedOrganizationResolution(
      { prospectId: prospect.id, conversionIdempotencyKey: idempotencyKey, organizationCreateHandoff: handoff },
      steps2,
    );
    expect(result.kind).toBe('created');
    expect(createInvocations).toBe(1);
    expect(await prisma.organization.count({ where: { vatId: vat } })).toBe(1);

    const attempts = await prisma.prospectConversionAttempt.findMany({
      where: { idempotencyKey },
    });
    expect(attempts).toHaveLength(1);
    expect(attempts[0]?.status).toBe('SUCCEEDED');
  });

  it('partial failure after createWithAdmin commits: orphan PENDING org survives; retry links (no duplicate create)', async () => {
    const harness = buildRealOrganizationsConversionHarness(prisma, duplicateCheck, orgIds);
    const ts = Date.now();
    const vat = `DEPART${ts}`;
    const legal = `partial-fail-${ts}`;
    const prospect = await prisma.prospect.create({
      data: {
        companyName: `PG Partial Fail ${ts}`,
        businessType: BusinessType.RENTAL,
        status: ProspectStatus.QUALIFIED,
        email: `pg-partial-${ts}@prs-p3-test.invalid`,
        companyIdentity: {
          create: { vatIdNormalized: vat, legalNameNormalized: legal },
        },
      },
    });
    prospectIds.push(prospect.id);
    const idempotencyKey = `idem-partial-${ts}`;
    const handoff = pgTestAdminHandoff();
    let orphanOrgId: string | undefined;

    const postCreateFailPort: ProspectConversionOrganizationsPort = {
      duplicateCheck: (dto, ctx) => harness.port.duplicateCheck(dto, ctx),
      duplicateCheckInTransaction: (tx, dto, ctx) =>
        harness.port.duplicateCheckInTransaction(tx, dto, ctx),
      createWithAdmin: async (input, ctx) => {
        const result = await harness.adapter.createWithAdmin(input, ctx);
        orphanOrgId = result.organization.id;
        if (!orgIds.includes(orphanOrgId)) {
          orgIds.push(orphanOrgId);
        }
        throw new Error('PG harness post-create saga failure');
      },
    };
    const failingSaga = new ProspectConversionSagaService(
      prisma as unknown as PrismaService,
      postCreateFailPort,
    );

    const steps1 = await failingSaga.runSteps1Through4({
      prospectId: prospect.id,
      conversionIdempotencyKey: idempotencyKey,
    });
    await expect(
      failingSaga.executeRoutedOrganizationResolution(
        { prospectId: prospect.id, conversionIdempotencyKey: idempotencyKey, organizationCreateHandoff: handoff },
        steps1,
      ),
    ).rejects.toThrow('PG harness post-create saga failure');

    expect(orphanOrgId).toBeDefined();
    const orphan = await prisma.organization.findUnique({ where: { id: orphanOrgId! } });
    expect(orphan?.vatId).toBe(vat);
    expect(orphan?.status).toBe(OrganizationStatus.PENDING);

    const attemptAfterFail = await prisma.prospectConversionAttempt.findFirst({
      where: { idempotencyKey },
    });
    expect(attemptAfterFail?.status).not.toBe('SUCCEEDED');
    expect(attemptAfterFail?.organizationId ?? null).toBeNull();

    harness.realCreates = 0;
    const steps2 = await harness.saga.runSteps1Through4({
      prospectId: prospect.id,
      conversionIdempotencyKey: idempotencyKey,
    });
    const retry = await harness.saga.executeRoutedOrganizationResolution(
      { prospectId: prospect.id, conversionIdempotencyKey: idempotencyKey, organizationCreateHandoff: handoff },
      steps2,
    );

    expect(await prisma.organization.count({ where: { vatId: vat } })).toBe(1);
    expect(harness.realCreates).toBe(0);
    expect(retry.kind).toBe('linked');
    if (retry.kind === 'linked') {
      expect(retry.organizationId).toBe(orphanOrgId);
    }

    const attemptAfterRetry = await prisma.prospectConversionAttempt.findFirst({
      where: { idempotencyKey },
    });
    expect(attemptAfterRetry?.status).toBe('LINK_PENDING');
    expect(attemptAfterRetry?.organizationId).toBe(orphanOrgId);
  });

  it('real OrganizationsService port: parallel VAT+legal without website (producer on main)', async () => {
    const harness = buildRealOrganizationsConversionHarness(prisma, duplicateCheck, orgIds);
    const realSaga = harness.saga;

    const ts = Date.now();
    const vat = `DERERAL${ts}`;
    const legal = `rr3-legal-${ts}`;
    const mkProspect = async (suffix: string, email: string) =>
      prisma.prospect.create({
        data: {
          companyName: `RR3 Real Port ${ts} ${suffix}`,
          businessType: BusinessType.RENTAL,
          status: ProspectStatus.QUALIFIED,
          email,
          companyIdentity: {
            create: {
              vatIdNormalized: vat,
              legalNameNormalized: legal,
            },
          },
        },
      });

    const [prospectA, prospectB] = await Promise.all([
      mkProspect('A', `rr3-real-a-${ts}@prs-p3-test.invalid`),
      mkProspect('B', `rr3-real-b-${ts}@prs-p3-test.invalid`),
    ]);
    prospectIds.push(prospectA.id, prospectB.id);

    const runReal = async (prospectId: string, idempotencyKey: string) => {
      const steps = await realSaga.runSteps1Through4({
        prospectId,
        conversionIdempotencyKey: idempotencyKey,
      });
      return realSaga.executeRoutedOrganizationResolution(
        {
          prospectId,
          conversionIdempotencyKey: idempotencyKey,
          organizationCreateHandoff: pgTestAdminHandoff(),
        },
        steps,
      );
    };

    const [a, b] = await Promise.all([
      runReal(prospectA.id, `rr3-a-${ts}`),
      runReal(prospectB.id, `rr3-b-${ts}`),
    ]);

    expect(harness.realCreates).toBe(1);
    const created = [a, b].filter((o) => o.kind === 'created');
    const linked = [a, b].filter((o) => o.kind === 'linked');
    expect(created).toHaveLength(1);
    expect(linked).toHaveLength(1);

    const orgId = created[0]?.kind === 'created' ? created[0].organizationId : linked[0]?.organizationId;
    if (orgId) {
      const row = await prisma.organization.findUnique({ where: { id: orgId } });
      expect(row?.vatId).toBe(vat);
      expect(row?.legalCompanyName).toBe(legal);
      expect(row?.status).toBe(OrganizationStatus.PENDING);
    }
  });
});