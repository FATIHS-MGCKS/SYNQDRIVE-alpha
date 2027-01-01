import { NotFoundException, NotImplementedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { BusinessType, ProspectPriority, ProspectStatus } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { ProspectsService } from './prospects.service';
import { ProspectGeocodeJobProducerService } from './geocode/prospect-geocode-job.producer.service';
import { prospectGeocodeJobProducerTestingStub } from './geocode/prospect-geocode-job.producer.testing.stub';
import { ProspectLeadScoreService } from './lead-score/prospect-lead-score.service';
import { prospectLeadScoreServiceTestingStub } from './lead-score/prospect-lead-score.service.testing.stub';

describe('ProspectsService — convertToOrganization P7 deferral (P3-011)', () => {
  const prospectId = '11111111-1111-1111-1111-111111111111';
  const activeProspect = {
    id: prospectId,
    companyName: 'Acme',
    businessType: BusinessType.RENTAL,
    status: ProspectStatus.QUALIFIED,
    priority: ProspectPriority.LOW,
    archivedAt: null,
  };

  let service: ProspectsService;
  const prisma = {
    prospect: {
      findFirst: jest.fn(),
    },
    organization: {
      create: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        ProspectsService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: ProspectGeocodeJobProducerService,
          useValue: prospectGeocodeJobProducerTestingStub,
        },
        {
          provide: ProspectLeadScoreService,
          useValue: prospectLeadScoreServiceTestingStub(),
        },
      ],
    }).compile();
    service = moduleRef.get(ProspectsService);
  });

  it('throws NotFound when prospect is missing or archived', async () => {
    prisma.prospect.findFirst.mockResolvedValue(null);
    await expect(service.convertToOrganization(prospectId)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.organization.create).not.toHaveBeenCalled();
  });

  it('throws NotFound when prospect is already CONVERTED', async () => {
    prisma.prospect.findFirst.mockResolvedValue({
      ...activeProspect,
      status: ProspectStatus.CONVERTED,
    });
    await expect(service.convertToOrganization(prospectId)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.organization.create).not.toHaveBeenCalled();
  });

  it('fails closed with PRS_CONVERSION_DEFERRED_P7 and does not mutate organization', async () => {
    prisma.prospect.findFirst.mockResolvedValue(activeProspect);
    await expect(service.convertToOrganization(prospectId)).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'PRS_CONVERSION_DEFERRED_P7',
        deferredUnit: 'PRS-U-P7-001',
        raceSafetyGate: 'PENDING_SUPERVISOR_VERIFICATION',
      }),
    });
    expect(prisma.organization.create).not.toHaveBeenCalled();
  });

  it('NotImplementedException carries structured deferral payload', async () => {
    prisma.prospect.findFirst.mockResolvedValue(activeProspect);
    let caught: unknown;
    try {
      await service.convertToOrganization(prospectId);
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(NotImplementedException);
    expect((caught as NotImplementedException).getResponse()).toEqual(
      expect.objectContaining({
        code: 'PRS_CONVERSION_DEFERRED_P7',
        ownerDecision: 'PRS-OD-007',
      }),
    );
  });
});