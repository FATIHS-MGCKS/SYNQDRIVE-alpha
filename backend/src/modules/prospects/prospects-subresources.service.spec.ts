import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '@shared/database/prisma.service';
import { ProspectsService } from './prospects.service';
import { ProspectGeocodeJobProducerService } from './geocode/prospect-geocode-job.producer.service';
import { prospectGeocodeJobProducerTestingStub } from './geocode/prospect-geocode-job.producer.testing.stub';
import { ProspectLeadScoreService } from './lead-score/prospect-lead-score.service';
import { prospectLeadScoreServiceTestingStub } from './lead-score/prospect-lead-score.service.testing.stub';

describe('ProspectsService — contacts/locations sub-resources', () => {
  const prospectId = '11111111-1111-1111-1111-111111111111';
  const contactId = '22222222-2222-2222-2222-222222222222';
  const locationId = '33333333-3333-3333-3333-333333333333';

  let service: ProspectsService;
  let prisma: {
    prospect: { findFirst: jest.Mock };
    prospectContact: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
      delete: jest.Mock;
    };
    prospectLocation: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
      delete: jest.Mock;
    };
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      prospect: { findFirst: jest.fn().mockResolvedValue({ id: prospectId }) },
      prospectContact: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        delete: jest.fn(),
      },
      prospectLocation: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        delete: jest.fn(),
      },
      $transaction: jest.fn(async (fn: (tx: typeof prisma) => Promise<unknown>) => fn(prisma)),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        ProspectsService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: ProspectGeocodeJobProducerService,
          useValue: prospectGeocodeJobProducerTestingStub,
        },
      ],
    }).compile();

    service = moduleRef.get(ProspectsService);
  });

  it('listContactsAdmin requires an active prospect', async () => {
    prisma.prospect.findFirst.mockResolvedValueOnce(null);
    await expect(service.listContactsAdmin(prospectId)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('createContactAdmin normalizes email and sets primary', async () => {
    prisma.prospectContact.create.mockResolvedValue({
      id: contactId,
      prospectId,
      isPrimary: true,
      contactName: 'Ada',
      email: 'Ada@Example.COM',
      phone: '+49  30  123',
      roleLabel: null,
      emailNormalized: 'ada@example.com',
      phoneNormalized: '+49 30 123',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const dto = await service.createContactAdmin(prospectId, {
      contactName: 'Ada',
      email: 'Ada@Example.COM',
      phone: '+49  30  123',
      isPrimary: true,
    });

    expect(prisma.prospectContact.updateMany).toHaveBeenCalledWith({
      where: { prospectId, isPrimary: true },
      data: { isPrimary: false },
    });
    expect(prisma.prospectContact.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          emailNormalized: 'ada@example.com',
          phoneNormalized: '+49 30 123',
          isPrimary: true,
        }),
      }),
    );
    expect(dto.id).toBe(contactId);
  });

  it('deleteLocationAdmin returns the deleted projection', async () => {
    const row = {
      id: locationId,
      prospectId,
      isPrimary: false,
      street: null,
      postalCode: null,
      city: 'Berlin',
      stateRegion: null,
      country: 'DE',
      latitude: null,
      longitude: null,
      geocodeSource: null,
      geocodeAccuracy: null,
      verifiedAt: null,
      unlocatedReason: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    prisma.prospectLocation.findFirst.mockResolvedValue(row);

    const deleted = await service.deleteLocationAdmin(prospectId, locationId);
    expect(deleted.city).toBe('Berlin');
    expect(prisma.prospectLocation.delete).toHaveBeenCalledWith({ where: { id: locationId } });
  });
});