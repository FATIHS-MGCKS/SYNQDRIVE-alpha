/**
 * PRS-P7-001 — createWithAdmin identity producer (disposable PostgreSQL).
 *
 * ORG_CREATE_IDENTITY_PG=1 \
 * DATABASE_URL=postgresql://synqdrive:synqdrive@127.0.0.1:5432/synqdrive_org_create_identity_p7_001 \
 * npm test -- --runInBand organizations-create-identity.postgres
 */
import { randomUUID } from 'node:crypto';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { BusinessType, OrganizationStatus, PrismaClient } from '@prisma/client';
import { AuditService } from '@modules/activity-log/audit.service';
import { PrismaService } from '@shared/database/prisma.service';
import { OrganizationsDuplicateCheckService } from './organizations-duplicate-check.service';
import { OrganizationsService } from './organizations.service';
import {
  assertOrgCreateIdentityDisposablePostgresPreflight,
  isOrgCreateIdentityPostgresIntegrationEnabled,
} from './testing/org-create-identity-disposable-postgres-preflight';

const describePg = isOrgCreateIdentityPostgresIntegrationEnabled() ? describe : describe.skip;

async function cleanupOrg(
  prisma: PrismaClient,
  orgId: string,
  userIds: string[] = [],
) {
  await prisma.organizationMembership.deleteMany({ where: { organizationId: orgId } });
  for (const userId of userIds) {
    await prisma.user.delete({ where: { id: userId } }).catch(() => undefined);
  }
  await prisma.organization.delete({ where: { id: orgId } }).catch(() => undefined);
}

describePg('OrganizationsService.createWithAdmin identity (disposable PostgreSQL)', () => {
  jest.setTimeout(120_000);

  const prisma = new PrismaClient();
  let service: OrganizationsService;
  let duplicateCheck: OrganizationsDuplicateCheckService;
  const orgIds: string[] = [];
  const userIds: string[] = [];

  beforeAll(async () => {
    assertOrgCreateIdentityDisposablePostgresPreflight();
    await prisma.$connect();
    const audit = { record: jest.fn().mockResolvedValue(undefined) } as unknown as AuditService;
    duplicateCheck = new OrganizationsDuplicateCheckService(prisma as unknown as PrismaService, audit);
    service = new OrganizationsService(
      prisma as unknown as PrismaService,
      audit,
      {
        ensureDefaultRoles: jest.fn().mockResolvedValue(undefined),
        assertOrganizationSystemRolesProvisioned: jest.fn().mockResolvedValue(undefined),
      } as never,
      { aggregateDerivedFleetStatusCounts: jest.fn().mockResolvedValue({}) } as never,
      { get: () => null } as unknown as ModuleRef,
    );
  });

  afterAll(async () => {
    for (const orgId of orgIds) {
      const members = await prisma.organizationMembership.findMany({ where: { organizationId: orgId } });
      for (const m of members) {
        if (!userIds.includes(m.userId)) userIds.push(m.userId);
      }
      await cleanupOrg(prisma, orgId, userIds);
    }
    await prisma.$disconnect();
  });

  const adminHandoff = (suffix: string) => ({
    name: `Admin ${suffix}`,
    email: `org-id-p7-${suffix}-${randomUUID()}@create-identity.test`,
    password: 'Str0ng!Passw0rd-1',
  });

  const sharedCompanyIdentity = (ts: number) => ({
    companyName: `P7 Shared Co ${ts}`,
    businessType: BusinessType.RENTAL,
    vatId: `DEP7SHARED${ts}`,
    legalCompanyName: `P7 Shared Legal ${ts} GmbH`,
    zip: '80331',
    email: `billing-shared-${ts}@create-identity.test`,
  });

  it('persists vatId, legalCompanyName, and zip atomically on insert (PENDING status)', async () => {
    const ts = Date.now();
    const { organization } = await service.createWithAdmin(
      {
        ...sharedCompanyIdentity(ts),
        companyName: `P7 Atomic ${ts}`,
        vatId: `DEP7ATOMIC${ts}`,
      },
      adminHandoff(`atomic-${ts}`),
    );
    orgIds.push(organization.id);

    const row = await prisma.organization.findUnique({ where: { id: organization.id } });
    expect(row?.status).toBe(OrganizationStatus.PENDING);
    expect(row?.vatId).toBe(`DEP7ATOMIC${ts}`);
    expect(row?.legalCompanyName).toBe(`P7 Shared Legal ${ts} GmbH`);
    expect(row?.zip).toBe('80331');
  });

  it('rolls back on partial failure — no org row and no identity columns persisted', async () => {
    const ts = Date.now();
    const email = `rollback-${randomUUID()}@create-identity.test`;
    const failingService = new OrganizationsService(
      prisma as unknown as PrismaService,
      { record: jest.fn() } as unknown as AuditService,
      {
        ensureDefaultRoles: jest.fn().mockResolvedValue(undefined),
        assertOrganizationSystemRolesProvisioned: jest
          .fn()
          .mockRejectedValue(
            new BadRequestException({
              code: 'ORGANIZATION_ONBOARDING_INCOMPLETE',
              message: 'Default organization roles were not provisioned completely',
            }),
          ),
      } as never,
      { aggregateDerivedFleetStatusCounts: jest.fn() } as never,
      { get: () => null } as unknown as ModuleRef,
    );

    const vat = `DEP7RB${ts}`;
    await expect(
      failingService.createWithAdmin(
        { ...sharedCompanyIdentity(ts), vatId: vat },
        { name: 'Rb', email, password: 'Str0ng!Passw0rd-1' },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(await prisma.user.findUnique({ where: { email } })).toBeNull();
    expect(await prisma.organization.findFirst({ where: { vatId: vat } })).toBeNull();
  });

  it('retry after success is idempotent — duplicate admin email rejects without second org', async () => {
    const ts = Date.now();
    const email = `dup-retry-${randomUUID()}@create-identity.test`;
    const orgData = { ...sharedCompanyIdentity(ts), vatId: `DEP7RETRY${ts}` };
    const admin = { name: 'Retry', email, password: 'Str0ng!Passw0rd-1' };

    const first = await service.createWithAdmin(orgData, admin);
    orgIds.push(first.organization.id);
    const user = await prisma.user.findUnique({ where: { email } });
    if (user) userIds.push(user.id);

    await expect(service.createWithAdmin(orgData, admin)).rejects.toBeInstanceOf(ConflictException);

    expect(await prisma.organization.count({ where: { vatId: `DEP7RETRY${ts}` } })).toBe(1);
  });

  it('concurrent conversion-style creates for same company identity serialize on shared admin email', async () => {
    const ts = Date.now();
    const email = `race-${randomUUID()}@create-identity.test`;
    const orgData = { ...sharedCompanyIdentity(ts), vatId: `DEP7RACE${ts}` };
    const admin = { name: 'Race', email, password: 'Str0ng!Passw0rd-1' };

    const results = await Promise.allSettled([
      service.createWithAdmin(orgData, admin),
      service.createWithAdmin(orgData, admin),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    if (fulfilled[0].status === 'fulfilled') {
      orgIds.push(fulfilled[0].value.organization.id);
      const row = await prisma.organization.findUnique({
        where: { id: fulfilled[0].value.organization.id },
      });
      expect(row?.vatId).toBe(`DEP7RACE${ts}`);
      expect(row?.legalCompanyName).toBe(`P7 Shared Legal ${ts} GmbH`);
      expect(row?.zip).toBe('80331');
    }
    const user = await prisma.user.findUnique({ where: { email } });
    if (user) userIds.push(user.id);
    expect(await prisma.organization.count({ where: { vatId: `DEP7RACE${ts}` } })).toBe(1);
  });

  it('AF-004 duplicate-check sees persisted vatId, legalCompanyName, and zip on real row', async () => {
    const ts = Date.now();
    const vat = `DEAF004${ts}`;
    const legal = `AF-004 Legal ${ts}`;
    const zip = '20095';
    const { organization } = await service.createWithAdmin(
      {
        companyName: `AF004 seed ${ts}`,
        businessType: BusinessType.RENTAL,
        vatId: vat,
        legalCompanyName: legal,
        zip,
      },
      adminHandoff(`af004-${ts}`),
    );
    orgIds.push(organization.id);

    const byVat = await duplicateCheck.check(
      { vatId: vat.toLowerCase() },
      { actorUserId: randomUUID() },
    );
    expect(byVat.outcome).toBe('MATCH_UNIQUE');
    expect(byVat.candidates[0]?.organizationId).toBe(organization.id);

    const byLegal = await duplicateCheck.check({ legalCompanyName: legal }, { actorUserId: randomUUID() });
    expect(byLegal.outcome).toBe('MATCH_UNIQUE');
    expect(byLegal.candidates[0]?.organizationId).toBe(organization.id);
  });
});
