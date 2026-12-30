import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ProspectResearchAdmissionSource, ProspectResearchSnapshotStatus } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { ProspectsService } from './prospects.service';
import { ProspectGeocodeJobProducerService } from './geocode/prospect-geocode-job.producer.service';
import { prospectGeocodeJobProducerTestingStub } from './geocode/prospect-geocode-job.producer.testing.stub';
import { ProspectLeadScoreService } from './lead-score/prospect-lead-score.service';
import { prospectLeadScoreServiceTestingStub } from './lead-score/prospect-lead-score.service.testing.stub';

describe('ProspectsService — research snapshots', () => {
  const prospectId = '11111111-1111-1111-1111-111111111111';
  const snapshotId = '44444444-4444-4444-4444-444444444444';

  let service: ProspectsService;
  let prospectLeadScores: {
    scheduleRecalculateForProspectIds: jest.Mock;
    recalculateAndPersist: jest.Mock;
    findLatestForProspect: jest.Mock;
  };
  let prisma: {
    prospect: { findFirst: jest.Mock; update: jest.Mock };
    prospectResearchSnapshot: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      findUniqueOrThrow: jest.Mock;
      aggregate: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
    };
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      prospect: {
        findFirst: jest.fn().mockResolvedValue({ id: prospectId }),
        update: jest.fn(),
      },
      prospectResearchSnapshot: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        aggregate: jest.fn().mockResolvedValue({ _max: { sequenceNumber: 1 } }),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      $transaction: jest.fn(async (fn: (tx: typeof prisma) => Promise<unknown>) => fn(prisma)),
    };

    prospectLeadScores = {
      ...prospectLeadScoreServiceTestingStub(),
      scheduleRecalculateForProspectIds: jest.fn().mockResolvedValue(undefined),
      recalculateAndPersist: jest.fn(),
      findLatestForProspect: jest.fn(),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        ProspectsService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: ProspectGeocodeJobProducerService,
          useValue: prospectGeocodeJobProducerTestingStub,
        },
        { provide: ProspectLeadScoreService, useValue: prospectLeadScores },
      ],
    }).compile();

    service = moduleRef.get(ProspectsService);
  });

  it('listResearchSnapshotsAdmin requires an active prospect', async () => {
    prisma.prospect.findFirst.mockResolvedValueOnce(null);
    await expect(service.listResearchSnapshotsAdmin(prospectId)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('createResearchSnapshotAdmin appends next sequence number as PENDING', async () => {
    const createdAt = new Date();
    prisma.prospectResearchSnapshot.create.mockResolvedValue({
      id: snapshotId,
      prospectId,
      sequenceNumber: 2,
      contractVersion: '1.1.0-draft',
      admissionSource: ProspectResearchAdmissionSource.MANUAL,
      status: ProspectResearchSnapshotStatus.PENDING,
      researchedAt: null,
      rowPayload: { company_name: 'Acme' },
      contentSha256: 'abc',
      admittedAt: null,
      supersededAt: null,
      createdByUserId: 'user-1',
      createdAt,
      sources: [],
    });

    const dto = await service.createResearchSnapshotAdmin(
      prospectId,
      {
        rowPayload: { company_name: 'Acme' },
        admissionSource: ProspectResearchAdmissionSource.MANUAL,
      },
      'user-1',
    );

    expect(prisma.prospectResearchSnapshot.aggregate).toHaveBeenCalled();
    expect(prisma.prospectResearchSnapshot.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          sequenceNumber: 2,
          status: ProspectResearchSnapshotStatus.PENDING,
        }),
      }),
    );
    expect(dto.id).toBe(snapshotId);
    expect(dto.status).toBe(ProspectResearchSnapshotStatus.PENDING);
  });

  it('admitResearchSnapshotAdmin rejects non-PENDING snapshots', async () => {
    prisma.prospectResearchSnapshot.findFirst.mockResolvedValueOnce({
      id: snapshotId,
      prospectId,
      status: ProspectResearchSnapshotStatus.ADMITTED,
    });
    await expect(
      service.admitResearchSnapshotAdmin(prospectId, snapshotId),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('admitResearchSnapshotAdmin supersedes prior ADMITTED rows', async () => {
    const now = new Date();
    prisma.prospectResearchSnapshot.findFirst.mockResolvedValueOnce({
      id: snapshotId,
      prospectId,
      status: ProspectResearchSnapshotStatus.PENDING,
      sequenceNumber: 3,
    });
    prisma.prospectResearchSnapshot.findUniqueOrThrow.mockResolvedValueOnce({
      id: snapshotId,
      prospectId,
      sequenceNumber: 3,
      contractVersion: '1.1.0-draft',
      admissionSource: ProspectResearchAdmissionSource.MANUAL,
      status: ProspectResearchSnapshotStatus.ADMITTED,
      researchedAt: null,
      rowPayload: {},
      contentSha256: null,
      admittedAt: now,
      supersededAt: null,
      createdByUserId: null,
      createdAt: now,
      sources: [],
    });

    await service.admitResearchSnapshotAdmin(prospectId, snapshotId);

    expect(prisma.prospectResearchSnapshot.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: ProspectResearchSnapshotStatus.ADMITTED,
        }),
        data: expect.objectContaining({
          status: ProspectResearchSnapshotStatus.SUPERSEDED,
        }),
      }),
    );
    expect(prisma.prospect.update).toHaveBeenCalledWith({
      where: { id: prospectId },
      data: { currentAdmittedSnapshotId: snapshotId },
    });
    expect(prospectLeadScores.scheduleRecalculateForProspectIds).toHaveBeenCalledWith(
      [prospectId],
      'research_admission',
    );
    expect(prospectLeadScores.recalculateAndPersist).not.toHaveBeenCalled();
  });

  it('admitResearchSnapshotAdmin returns admitted snapshot when lead score schedule swallows errors', async () => {
    const now = new Date();
    prisma.prospectResearchSnapshot.findFirst.mockResolvedValueOnce({
      id: snapshotId,
      prospectId,
      status: ProspectResearchSnapshotStatus.PENDING,
      sequenceNumber: 1,
    });
    prisma.prospectResearchSnapshot.findUniqueOrThrow.mockResolvedValueOnce({
      id: snapshotId,
      prospectId,
      sequenceNumber: 1,
      contractVersion: '1.1.0-draft',
      admissionSource: ProspectResearchAdmissionSource.MANUAL,
      status: ProspectResearchSnapshotStatus.ADMITTED,
      researchedAt: null,
      rowPayload: {},
      contentSha256: null,
      admittedAt: now,
      supersededAt: null,
      createdByUserId: null,
      createdAt: now,
      sources: [],
    });
    prospectLeadScores.scheduleRecalculateForProspectIds.mockImplementationOnce(
      async (ids: Iterable<string>) => {
        for (const _id of ids) {
          try {
            await Promise.reject(new Error('lead score persist failed'));
          } catch {
            // mirror ProspectLeadScoreService best-effort swallow
          }
        }
      },
    );

    const dto = await service.admitResearchSnapshotAdmin(prospectId, snapshotId);

    expect(dto.status).toBe(ProspectResearchSnapshotStatus.ADMITTED);
    expect(prospectLeadScores.scheduleRecalculateForProspectIds).toHaveBeenCalledWith(
      [prospectId],
      'research_admission',
    );
  });
});