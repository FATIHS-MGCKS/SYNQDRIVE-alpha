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

describePg('ProspectsService — deleteAdmin archive (disposable PostgreSQL)', () => {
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
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    const ts = Date.now();
    const actor = await prisma.user.create({
      data: {
        email: `prospect-archive-${ts}@example.com`,
        authProviderId: `clerk-prospect-archive-${ts}`,
      },
    });
    actorUserId = actor.id;

    const prospect = await prisma.prospect.create({
      data: {
        companyName: `Archive PG ${ts}`,
        businessType: BusinessType.RENTAL,
        status: ProspectStatus.NEW,
        priority: ProspectPriority.MEDIUM,
      },
    });
    prospectId = prospect.id;

    const snapshot = await prisma.prospectResearchSnapshot.create({
      data: {
        prospectId,
        sequenceNumber: 1,
        contractVersion: 'v1',
        admissionSource: ProspectResearchAdmissionSource.MANUAL,
        status: ProspectResearchSnapshotStatus.ADMITTED,
        rowPayload: { companyName: `Archive PG ${ts}` },
      },
    });

    await prisma.$transaction([
      prisma.prospectCompanyIdentity.create({
        data: { prospectId, brandName: 'Brand' },
      }),
      prisma.prospectLocation.create({
        data: { prospectId, city: 'Berlin', isPrimary: true },
      }),
      prisma.prospectContact.create({
        data: { prospectId, contactName: 'Ada', isPrimary: true },
      }),
      prisma.prospectDigitalPresence.create({
        data: { prospectId, websiteUrl: 'https://example.com' },
      }),
      prisma.prospectFleetProfile.create({
        data: { prospectId, fleetCountEstimate: 3 },
      }),
      prisma.prospectResearchSource.create({
        data: { snapshotId: snapshot.id, sortOrder: 0, url: 'https://source.example' },
      }),
    ]);
  });

  afterEach(async () => {
    await prisma.prospectResearchSource.deleteMany({
      where: { snapshot: { prospectId } },
    });
    await prisma.prospectResearchSnapshot.deleteMany({ where: { prospectId } });
    await prisma.prospectCompanyIdentity.deleteMany({ where: { prospectId } });
    await prisma.prospectLocation.deleteMany({ where: { prospectId } });
    await prisma.prospectContact.deleteMany({ where: { prospectId } });
    await prisma.prospectDigitalPresence.deleteMany({ where: { prospectId } });
    await prisma.prospectFleetProfile.deleteMany({ where: { prospectId } });
    await prisma.prospect.deleteMany({ where: { id: prospectId } });
    await prisma.user.deleteMany({ where: { id: actorUserId } });
  });

  it('soft-archives without removing child tables or research sources', async () => {
    const beforeDelete = Date.now();
    await service.deleteAdmin(prospectId, actorUserId);
    const afterDelete = Date.now();

    const row = await prisma.prospect.findUniqueOrThrow({ where: { id: prospectId } });
    expect(row.archivedAt).not.toBeNull();
    expect(row.archivedAt!.getTime()).toBeGreaterThanOrEqual(beforeDelete);
    expect(row.archivedAt!.getTime()).toBeLessThanOrEqual(afterDelete);
    expect(row.archivedByUserId).toBe(actorUserId);
    const archivedAtIso = row.archivedAt!.toISOString();

    expect(await prisma.prospectCompanyIdentity.count({ where: { prospectId } })).toBe(1);
    expect(await prisma.prospectLocation.count({ where: { prospectId } })).toBe(1);
    expect(await prisma.prospectContact.count({ where: { prospectId } })).toBe(1);
    expect(await prisma.prospectDigitalPresence.count({ where: { prospectId } })).toBe(1);
    expect(await prisma.prospectFleetProfile.count({ where: { prospectId } })).toBe(1);
    expect(await prisma.prospectResearchSnapshot.count({ where: { prospectId } })).toBe(1);
    expect(await prisma.prospectResearchSource.count({
      where: { snapshot: { prospectId } },
    })).toBe(1);

    await expect(service.findDetailById(prospectId)).resolves.toBeNull();

    const idempotent = await service.deleteAdmin(prospectId, actorUserId);
    expect(idempotent.id).toBe(prospectId);
    const afterRepeat = await prisma.prospect.findUniqueOrThrow({ where: { id: prospectId } });
    expect(afterRepeat.archivedAt?.toISOString()).toBe(archivedAtIso);
    expect(afterRepeat.archivedByUserId).toBe(actorUserId);
  });
});