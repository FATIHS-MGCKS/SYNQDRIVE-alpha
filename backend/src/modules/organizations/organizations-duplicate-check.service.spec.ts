import { ActivityAction, OrganizationStatus } from '@prisma/client';
import { OrganizationsDuplicateCheckService } from './organizations-duplicate-check.service';
import type { PrismaService } from '@shared/database/prisma.service';
import type { AuditService } from '@modules/activity-log/audit.service';

describe('OrganizationsDuplicateCheckService', () => {
  const findMany = jest.fn();
  const organizationCreate = jest.fn();
  const transaction = jest.fn();
  const auditRecord = jest.fn();

  const prisma = {
    organization: {
      findMany,
      create: organizationCreate,
    },
    $transaction: transaction,
  } as unknown as PrismaService;

  const audit = { record: auditRecord } as unknown as AuditService;

  let service: OrganizationsDuplicateCheckService;

  beforeEach(() => {
    jest.clearAllMocks();
    findMany.mockResolvedValue([]);
    service = new OrganizationsDuplicateCheckService(prisma, audit);
  });

  it('does not invoke organization create or transactions', async () => {
    await service.check({ vatId: 'DE111' });
    expect(organizationCreate).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
  });

  it('taxId-only collision is MATCH_AMBIGUOUS (not strong VAT)', async () => {
    findMany.mockResolvedValue([
      {
        id: 'org-tax',
        companyName: 'Tax Co',
        legalCompanyName: null,
        status: OrganizationStatus.ACTIVE,
        website: null,
        email: null,
        phone: null,
        vatId: null,
        taxId: '12/345/67890',
        taxNumber: null,
        country: 'DE',
        address: null,
        city: null,
        zip: null,
      },
    ]);
    const result = await service.check({ taxId: '12/345/67890' });
    expect(result.outcome).toBe('MATCH_AMBIGUOUS');
    expect(result.candidates[0]?.matchKinds).toContain('tax_id');
    expect(result.candidates[0]?.matchKinds).not.toContain('vat');
  });

  it('loads companyName-only org for legal-name signal (legalCompanyName null)', async () => {
    findMany.mockResolvedValue([
      {
        id: 'org-cn',
        companyName: 'Muster Autovermietung GmbH',
        legalCompanyName: null,
        status: OrganizationStatus.ACTIVE,
        website: null,
        email: null,
        phone: null,
        vatId: null,
        taxId: null,
        taxNumber: null,
        country: 'DE',
        address: null,
        city: null,
        zip: null,
      },
    ]);
    const result = await service.check({ companyName: 'Muster Autovermietung GmbH' });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: { id: 'asc' },
        take: 501,
        where: expect.objectContaining({
          OR: expect.arrayContaining([
            expect.objectContaining({
              companyName: { contains: 'autovermietung', mode: 'insensitive' },
            }),
          ]),
        }),
      }),
    );
    expect(result.outcome).not.toBe('NO_MATCH');
    expect(result.candidates.length).toBeGreaterThanOrEqual(1);
  });

  it('finds true duplicate when signal-scoped prefetch returns matching row among decoys', async () => {
    findMany.mockResolvedValue([
      {
        id: 'decoy',
        companyName: 'Other',
        legalCompanyName: null,
        status: OrganizationStatus.ACTIVE,
        website: null,
        email: null,
        phone: null,
        vatId: 'DE999',
        taxId: null,
        taxNumber: null,
        country: 'DE',
        address: null,
        city: null,
        zip: null,
      },
      {
        id: 'org-match',
        companyName: 'Target',
        legalCompanyName: null,
        status: OrganizationStatus.ACTIVE,
        website: null,
        email: null,
        phone: null,
        vatId: 'DE111',
        taxId: null,
        taxNumber: null,
        country: 'DE',
        address: null,
        city: null,
        zip: null,
      },
    ]);
    const result = await service.check({ vatId: 'DE111' });
    expect(result.outcome).toBe('MATCH_UNIQUE');
    expect(result.prefetchTruncated).toBe(false);
    expect(result.candidates[0]?.organizationId).toBe('org-match');
  });

  it('prefetch truncation fail-closed: never NO_MATCH when limit exceeded', async () => {
    const prev = process.env.ORG_DUPLICATE_CHECK_PREFETCH_LIMIT;
    process.env.ORG_DUPLICATE_CHECK_PREFETCH_LIMIT = '2';
    findMany.mockResolvedValue([
      {
        id: '1',
        companyName: 'A',
        legalCompanyName: null,
        status: OrganizationStatus.ACTIVE,
        website: null,
        email: null,
        phone: null,
        vatId: 'DE999',
        taxId: null,
        taxNumber: null,
        country: 'DE',
        address: null,
        city: null,
        zip: null,
      },
      {
        id: '2',
        companyName: 'B',
        legalCompanyName: null,
        status: OrganizationStatus.ACTIVE,
        website: null,
        email: null,
        phone: null,
        vatId: 'DE998',
        taxId: null,
        taxNumber: null,
        country: 'DE',
        address: null,
        city: null,
        zip: null,
      },
      {
        id: '3',
        companyName: 'C',
        legalCompanyName: null,
        status: OrganizationStatus.ACTIVE,
        website: null,
        email: null,
        phone: null,
        vatId: 'DE997',
        taxId: null,
        taxNumber: null,
        country: 'DE',
        address: null,
        city: null,
        zip: null,
      },
    ]);
    const result = await service.check({ vatId: 'DEUNIQUE' });
    expect(result.prefetchTruncated).toBe(true);
    expect(result.outcome).toBe('MATCH_AMBIGUOUS');
    if (prev === undefined) delete process.env.ORG_DUPLICATE_CHECK_PREFETCH_LIMIT;
    else process.env.ORG_DUPLICATE_CHECK_PREFETCH_LIMIT = prev;
  });

  it('records structured audit on check', async () => {
    findMany.mockResolvedValue([
      {
        id: 'org-1',
        companyName: 'A',
        legalCompanyName: null,
        status: OrganizationStatus.ACTIVE,
        website: null,
        email: null,
        phone: null,
        vatId: 'DE111',
        taxId: null,
        taxNumber: null,
        country: 'DE',
        address: null,
        city: null,
        zip: null,
      },
    ]);
    await service.check({ vatId: 'DE111' }, { actorUserId: 'ma-1' });
    expect(auditRecord).toHaveBeenCalledWith(
      expect.objectContaining({
        actorUserId: 'ma-1',
        action: ActivityAction.EXECUTE,
        metaJson: expect.objectContaining({
          event: 'organization_duplicate_check',
          outcome: 'MATCH_UNIQUE',
          candidateOrganizationIds: ['org-1'],
        }),
      }),
    );
  });
});