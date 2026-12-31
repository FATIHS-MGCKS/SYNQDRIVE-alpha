import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '@shared/database/prisma.service';
import { ProspectLeadScoreService } from './prospect-lead-score.service';

describe('ProspectLeadScoreService', () => {
  let service: ProspectLeadScoreService;
  let prisma: {
    prospect: { findFirst: jest.Mock };
    prospectLeadScore: { findFirst: jest.Mock; create: jest.Mock };
    prospectActivity: { count: jest.Mock; findFirst: jest.Mock };
  };

  const prospectRow = {
    id: 'p-1',
    archivedAt: null,
    companyName: 'Acme',
    lastContactedAt: null,
    companyIdentity: {
      legalNameNormalized: 'acme gmbh',
      brandName: 'Acme',
    },
    locations: [
      {
        isPrimary: true,
        street: 'Main',
        city: 'Berlin',
        postalCode: '10115',
      },
    ],
    contacts: [{ isPrimary: true, email: 'a@acme.example', phone: null }],
    digitalPresence: {
      websiteExists: 'YES',
      websiteOperationalStatus: 'ACCESSIBLE',
      bookingCapabilityObserved: 'YES',
      bookingVerificationStatus: 'VERIFIED',
    },
    fleetProfile: {
      synqdrivePotentialBand: 'HIGH',
      qualificationRequirement: 'NONE',
      fleetCountExact: 20,
      fleetEvidenceConfidence: 'CONFIRMED',
      classifiedAdsCount: 18,
      fleetCountLowerBound: 15,
      fleetCountUpperBound: 25,
    },
    currentAdmittedSnapshot: {
      admittedAt: new Date('2026-12-01'),
      createdAt: new Date('2026-12-01'),
      sources: [{ url: 'https://example.com' }],
    },
  };

  beforeEach(async () => {
    prisma = {
      prospect: { findFirst: jest.fn() },
      prospectLeadScore: { findFirst: jest.fn(), create: jest.fn() },
      prospectActivity: {
        count: jest.fn().mockResolvedValue(0),
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        ProspectLeadScoreService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = moduleRef.get(ProspectLeadScoreService);
  });

  it('recalculateAndPersist inserts versioned score row', async () => {
    prisma.prospect.findFirst.mockResolvedValue(prospectRow);
    prisma.prospectLeadScore.create.mockImplementation(async ({ data }) => ({
      ...data,
      id: 'score-1',
      calculatedAt: new Date('2026-12-30T12:00:00.000Z'),
    }));

    const result = await service.recalculateAndPersist('p-1', 'manual_recalculate');

    expect(result.leadScore).toBeGreaterThan(0);
    expect(result.version).toBe('lead_score_v1.1.0');
    expect(prisma.prospectLeadScore.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          prospectId: 'p-1',
          triggerSource: 'manual_recalculate',
        }),
      }),
    );
  });

  it('throws when prospect missing', async () => {
    prisma.prospect.findFirst.mockResolvedValue(null);
    await expect(
      service.recalculateAndPersist('missing', 'manual_recalculate'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});