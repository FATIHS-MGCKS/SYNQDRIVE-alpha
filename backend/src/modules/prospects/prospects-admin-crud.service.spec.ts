import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { BusinessType, ProspectPriority, ProspectStatus } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { ProspectsService } from './prospects.service';

describe('ProspectsService — admin CRUD wiring', () => {
  const baseRow = {
    id: 'p-1',
    companyName: 'Acme',
    businessType: BusinessType.RENTAL,
    website: null,
    phone: null,
    email: null,
    contactName: null,
    city: null,
    country: null,
    fleetSizeEstimate: null,
    status: ProspectStatus.NEW,
    priority: ProspectPriority.LOW,
    notes: null,
    lastContactedAt: null,
    convertedOrgId: null,
    lockVersion: 2,
    exportRecordRef: null,
    externalResearchNamespace: null,
    externalResearchId: null,
    assignedToUserId: null,
    currentAdmittedSnapshotId: null,
    internalAcquisitionNotes: null,
    createdByUserId: null,
    updatedByUserId: null,
    legacyCanonicalBackfilledAt: null,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-02'),
  };

  let service: ProspectsService;
  let prisma: {
    prospect: {
      findMany: jest.Mock;
      count: jest.Mock;
      findUnique: jest.Mock;
      updateMany: jest.Mock;
      update: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      prospect: {
        findMany: jest.fn(),
        count: jest.fn(),
        findUnique: jest.fn(),
        updateMany: jest.fn(),
        update: jest.fn(),
      },
    };

    const moduleRef = await Test.createTestingModule({
      providers: [ProspectsService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = moduleRef.get(ProspectsService);
  });

  it('listAdmin returns cursor pagination meta', async () => {
    const rows = [
      { ...baseRow, id: 'p-2' },
      { ...baseRow, id: 'p-1' },
    ];
    prisma.prospect.findUnique.mockResolvedValueOnce({
      id: 'p-9',
      createdAt: new Date('2026-02-01'),
    });
    prisma.prospect.findMany.mockResolvedValueOnce([...rows, { ...baseRow, id: 'p-0' }]);
    prisma.prospect.count.mockResolvedValueOnce(3);

    const result = await service.listAdmin({ cursor: 'p-9', limit: 2 });

    expect(result.data).toHaveLength(2);
    expect(result.meta.nextCursor).toBe('p-1');
    expect(result.meta.total).toBe(3);
    expect(prisma.prospect.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
    );
  });

  it('updateFromDto throws LOCK_VERSION_CONFLICT when version mismatches', async () => {
    prisma.prospect.updateMany.mockResolvedValueOnce({ count: 0 });
    prisma.prospect.findUnique.mockResolvedValueOnce(baseRow);

    await expect(
      service.updateFromDto('p-1', { lockVersion: 1, notes: 'x' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.prospect.updateMany).toHaveBeenCalledWith({
      where: { id: 'p-1', lockVersion: 1 },
      data: expect.objectContaining({ notes: 'x', lockVersion: { increment: 1 } }),
    });
  });

  it('updateFromDto throws NotFoundException when prospect missing', async () => {
    prisma.prospect.updateMany.mockResolvedValueOnce({ count: 0 });
    prisma.prospect.findUnique.mockResolvedValueOnce(null);

    await expect(
      service.updateFromDto('missing', { lockVersion: 0, notes: 'x' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});