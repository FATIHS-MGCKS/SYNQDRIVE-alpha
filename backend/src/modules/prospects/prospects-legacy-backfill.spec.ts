import { Test } from '@nestjs/testing';
import { BusinessType, ProspectPriority, ProspectStatus } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { ProspectsService } from './prospects.service';
import { ProspectGeocodeJobProducerService } from './geocode/prospect-geocode-job.producer.service';
import { prospectGeocodeJobProducerTestingStub } from './geocode/prospect-geocode-job.producer.testing.stub';
import { ProspectLeadScoreService } from './lead-score/prospect-lead-score.service';
import { prospectLeadScoreServiceTestingStub } from './lead-score/prospect-lead-score.service.testing.stub';

describe('ProspectsService.backfillLegacyCanonicalProjections', () => {
  const prospectRow = {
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
    lockVersion: 0,
    exportRecordRef: null,
    externalResearchNamespace: null,
    externalResearchId: null,
    assignedToUserId: null,
    currentAdmittedSnapshotId: null,
    internalAcquisitionNotes: null,
    createdByUserId: null,
    updatedByUserId: null,
    legacyCanonicalBackfilledAt: null,
    archivedAt: null,
    archivedByUserId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    companyIdentity: null,
  };

  let service: ProspectsService;
  let prisma: {
    prospect: {
      findMany: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
    };
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      prospect: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      $transaction: jest.fn(),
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

  it('dry-run counts candidates without writing', async () => {
    prisma.prospect.findMany.mockResolvedValueOnce([prospectRow]);

    const result = await service.backfillLegacyCanonicalProjections({ dryRun: true });

    expect(result.dryRun).toBe(true);
    expect(result.examined).toBe(1);
    expect(result.wouldBackfill).toBe(1);
    expect(result.backfilled).toBe(0);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('skips already backfilled rows', async () => {
    prisma.prospect.findMany.mockResolvedValueOnce([
      {
        ...prospectRow,
        legacyCanonicalBackfilledAt: new Date(),
      },
    ]);

    const result = await service.backfillLegacyCanonicalProjections({ dryRun: false });

    expect(result.skipped).toBe(1);
    expect(result.backfilled).toBe(0);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});