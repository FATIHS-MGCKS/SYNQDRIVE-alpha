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