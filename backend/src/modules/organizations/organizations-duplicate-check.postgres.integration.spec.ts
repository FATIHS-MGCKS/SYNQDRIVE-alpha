/**
 * PRS-AF-004 — organization duplicate-check postgres integration (disposable DB).
 *
 * ORG_DUPLICATE_CHECK_PG=1 \
 * DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/synqdrive_org_duplicate_check_af004 \
 * npm test -- --runInBand organizations-duplicate-check.postgres
 */
import { OrganizationStatus } from '@prisma/client';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { AuditService } from '@modules/activity-log/audit.service';
import { OrganizationsDuplicateCheckService } from './organizations-duplicate-check.service';
import {
  assertOrgDuplicateCheckDisposablePostgresPreflight,
  isOrgDuplicateCheckPostgresIntegrationEnabled,
} from './testing/org-duplicate-check-disposable-postgres-preflight';

const describePg = isOrgDuplicateCheckPostgresIntegrationEnabled() ? describe : describe.skip;

describePg('OrganizationsDuplicateCheckService (disposable PostgreSQL)', () => {
  const prisma = new PrismaClient();
  let service: OrganizationsDuplicateCheckService;
  const orgIds: string[] = [];

  beforeAll(async () => {
    assertOrgDuplicateCheckDisposablePostgresPreflight();
    await prisma.$connect();
    const audit = { record: jest.fn().mockResolvedValue(undefined) } as unknown as AuditService;
    service = new OrganizationsDuplicateCheckService(
      prisma as unknown as PrismaService,
      audit,
    );
  });

  afterAll(async () => {
    if (orgIds.length) {
      await prisma.organization.deleteMany({ where: { id: { in: orgIds } } });
    }
    await prisma.$disconnect();
  });

  async function seedOrg(data: {
    companyName: string;
    legalCompanyName?: string;
    vatId?: string;
    status?: OrganizationStatus;
    website?: string;
  }) {
    const org = await prisma.organization.create({
      data: {
        companyName: data.companyName,
        legalCompanyName: data.legalCompanyName ?? null,
        businessType: 'RENTAL',
        status: data.status ?? OrganizationStatus.ACTIVE,
        vatId: data.vatId ?? null,
        website: data.website ?? null,
      },
    });
    orgIds.push(org.id);
    return org;
  }

  it('VAT format collision → MATCH_UNIQUE', async () => {
    await seedOrg({ companyName: 'VAT Org', vatId: 'DE 123 456 789' });
    const result = await service.check({ vatId: 'de123456789' });
    expect(result.outcome).toBe('MATCH_UNIQUE');
    expect(result.candidates).toHaveLength(1);
    expect(result.candidates[0]?.matchKinds).toContain('vat');
  });

  it('legal-name-only collisions → MATCH_AMBIGUOUS', async () => {
    const legal = 'Twin Legal Name GmbH';
    await seedOrg({ companyName: 'Display A', legalCompanyName: legal });
    await seedOrg({ companyName: 'Display B', legalCompanyName: legal });
    const result = await service.check({ legalCompanyName: legal });
    expect(result.outcome).toBe('MATCH_AMBIGUOUS');
    expect(result.candidates.length).toBeGreaterThanOrEqual(2);
  });

  it('clean input → NO_MATCH', async () => {
    const result = await service.check({
      companyName: `Unique ${Date.now()} GmbH`,
      vatId: `DEUNIQUE${Date.now()}`,
    });
    expect(result.outcome).toBe('NO_MATCH');
  });

  it('excludeOrganizationId omits self from candidates', async () => {
    const org = await seedOrg({
      companyName: 'Exclude Self',
      legalCompanyName: 'Exclude Self GmbH',
      vatId: 'DE999888777',
    });
    const result = await service.check({
      vatId: 'DE999888777',
      excludeOrganizationId: org.id,
    });
    expect(result.outcome).toBe('NO_MATCH');
  });

  it('excludes ARCHIVED organizations from candidate set', async () => {
    await seedOrg({
      companyName: 'Archived VAT',
      vatId: 'DEARCHIVED001',
      status: OrganizationStatus.ARCHIVED,
    });
    const result = await service.check({ vatId: 'DEARCHIVED001' });
    expect(result.outcome).toBe('NO_MATCH');
  });

  it('companyName-only stored org is not NO_MATCH on legal name collision', async () => {
    const displayName = 'Prefetch Fallback GmbH';
    await seedOrg({
      companyName: displayName,
      legalCompanyName: undefined,
    });
    const result = await service.check({ legalCompanyName: displayName });
    expect(result.outcome).toBe('MATCH_AMBIGUOUS');
    expect(result.candidates.some((c) => c.matchKinds.includes('legal_name'))).toBe(true);
  });

  it('taxId-only request never MATCH_UNIQUE', async () => {
    await seedOrg({
      companyName: 'Tax Only Org',
      vatId: undefined,
    });
    const taxOnly = await prisma.organization.update({
      where: { id: orgIds[orgIds.length - 1] },
      data: { taxId: '12/345/67890', vatId: null },
    });
    const result = await service.check({ taxId: '12/345/67890' });
    expect(result.outcome).toBe('MATCH_AMBIGUOUS');
    expect(result.candidates.some((c) => c.organizationId === taxOnly.id)).toBe(true);
    expect(result.candidates.every((c) => !c.matchKinds.includes('vat'))).toBe(true);
  });

  it('includes SUSPENDED organizations', async () => {
    await seedOrg({
      companyName: 'Suspended VAT',
      vatId: 'DESUSPEND001',
      status: OrganizationStatus.SUSPENDED,
    });
    const result = await service.check({ vatId: 'DESUSPEND001' });
    expect(result.outcome).toBe('MATCH_UNIQUE');
  });
});