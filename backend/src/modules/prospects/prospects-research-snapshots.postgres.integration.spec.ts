/**
 * PRS-U-P3-010 — research snapshot storage lifecycle against real PostgreSQL.
 */
import { ConflictException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  BusinessType,
  PrismaClient,
  ProspectPriority,
  ProspectResearchAdmissionSource,
  ProspectResearchSnapshotStatus,
  ProspectStatus,
} from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import {
  assertProspectsDisposablePg,
  isProspectsP3PostgresIntegrationEnabled,
} from './testing/prospects-disposable-pg.helper';
import { ProspectsService } from './prospects.service';
import { ProspectGeocodeJobProducerService } from './geocode/prospect-geocode-job.producer.service';
import { prospectGeocodeJobProducerTestingStub } from './geocode/prospect-geocode-job.producer.testing.stub';
import { ProspectLeadScoreService } from './lead-score/prospect-lead-score.service';
import { prospectLeadScoreServiceTestingStub } from './lead-score/prospect-lead-score.service.testing.stub';

const describePg = isProspectsP3PostgresIntegrationEnabled() ? describe : describe.skip;

describePg('ProspectsService — research snapshots (disposable PostgreSQL)', () => {
  jest.setTimeout(120_000);

  let prisma: PrismaClient;
  let service: ProspectsService;
  let prospectId: string;
  let actorUserId: string;

  beforeAll(async () => {
    assertProspectsDisposablePg();
    prisma = new PrismaClient();
    await prisma.$connect();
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

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  beforeEach(async () => {
    const ts = Date.now();
    const actor = await prisma.user.create({
      data: {
        email: `prs-p3-snap-${ts}@example.test`,
        authProviderId: `clerk-prs-p3-snap-${ts}`,
      },
    });
    actorUserId = actor.id;

    const prospect = await prisma.prospect.create({
      data: {
        companyName: `PG Snap ${ts}`,
        businessType: BusinessType.TAXI,
        status: ProspectStatus.NEW,
        priority: ProspectPriority.MEDIUM,
      },
    });
    prospectId = prospect.id;
  });

  afterEach(async () => {
    await prisma.prospectResearchSource.deleteMany({
      where: { snapshot: { prospectId } },
    });
    await prisma.prospectResearchSnapshot.deleteMany({ where: { prospectId } });
    await prisma.prospect.deleteMany({ where: { id: prospectId } });
    await prisma.user.deleteMany({ where: { id: actorUserId } });
  });

  it('appends PENDING rows, admits with supersede, rejects PENDING only', async () => {
    const first = await service.createResearchSnapshotAdmin(
      prospectId,
      {
        rowPayload: { company_name: 'Alpha' },
        admissionSource: ProspectResearchAdmissionSource.MANUAL,
        sources: [{ url: 'https://example.com/source-a' }],
      },
      actorUserId,
    );
    expect(first.sequenceNumber).toBe(1);
    expect(first.status).toBe(ProspectResearchSnapshotStatus.PENDING);

    const second = await service.createResearchSnapshotAdmin(
      prospectId,
      {
        rowPayload: { company_name: 'Beta' },
        admissionSource: ProspectResearchAdmissionSource.MANUAL,
      },
      actorUserId,
    );
    expect(second.sequenceNumber).toBe(2);

    const admittedFirst = await service.admitResearchSnapshotAdmin(prospectId, first.id);
    expect(admittedFirst.status).toBe(ProspectResearchSnapshotStatus.ADMITTED);

    const prospectRow = await prisma.prospect.findUniqueOrThrow({ where: { id: prospectId } });
    expect(prospectRow.currentAdmittedSnapshotId).toBe(first.id);

    const admittedSecond = await service.admitResearchSnapshotAdmin(prospectId, second.id);
    expect(admittedSecond.status).toBe(ProspectResearchSnapshotStatus.ADMITTED);

    const supersededFirst = await prisma.prospectResearchSnapshot.findUniqueOrThrow({
      where: { id: first.id },
    });
    expect(supersededFirst.status).toBe(ProspectResearchSnapshotStatus.SUPERSEDED);
    expect(supersededFirst.supersededAt).not.toBeNull();

    const third = await service.createResearchSnapshotAdmin(
      prospectId,
      { rowPayload: { company_name: 'Gamma' }, admissionSource: ProspectResearchAdmissionSource.MANUAL },
      actorUserId,
    );
    const rejected = await service.rejectResearchSnapshotAdmin(prospectId, third.id);
    expect(rejected.status).toBe(ProspectResearchSnapshotStatus.REJECTED);

    await expect(
      service.admitResearchSnapshotAdmin(prospectId, third.id),
    ).rejects.toBeInstanceOf(ConflictException);

    const listed = await service.listResearchSnapshotsAdmin(prospectId);
    expect(listed).toHaveLength(3);
    const detail = await service.findResearchSnapshotAdmin(prospectId, second.id);
    expect(detail.id).toBe(second.id);
  });
});