/**
 * PRS-U-P3-010 — admin list/create/update/detail against real PostgreSQL.
 */
import { ConflictException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  BusinessType,
  PrismaClient,
  ProspectPriority,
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

describePg('ProspectsService — admin CRUD (disposable PostgreSQL)', () => {
  jest.setTimeout(120_000);

  let prisma: PrismaClient;
  let service: ProspectsService;
  const prospectIds: string[] = [];
  const userIds: string[] = [];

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
        {
          provide: ProspectLeadScoreService,
          useValue: prospectLeadScoreServiceTestingStub(),
        },
      ],
    }).compile();
    service = moduleRef.get(ProspectsService);
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  afterEach(async () => {
    for (const prospectId of prospectIds.splice(0)) {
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
    }
    for (const userId of userIds.splice(0)) {
      await prisma.user.deleteMany({ where: { id: userId } });
    }
  });

  it('creates, lists, updates with lockVersion, and returns detail aggregate', async () => {
    const ts = Date.now();
    const actor = await prisma.user.create({
      data: {
        email: `prs-p3-crud-${ts}@example.test`,
        authProviderId: `clerk-prs-p3-crud-${ts}`,
      },
    });
    userIds.push(actor.id);

    const created = await service.createFromDto(
      {
        companyName: `PG CRUD ${ts}`,
        businessType: BusinessType.FLEET,
        status: ProspectStatus.NEW,
        priority: ProspectPriority.HIGH,
        city: 'Hamburg',
        country: 'DE',
      },
      actor.id,
    );
    prospectIds.push(created.id);
    expect(created.lockVersion).toBe(0);

    const list = await service.listAdmin({ page: 1, limit: 50, search: `PG CRUD ${ts}` });
    expect(list.data.some((row) => row.id === created.id)).toBe(true);
    expect(list.meta.total).toBeGreaterThanOrEqual(1);

    const updated = await service.updateFromDto(
      created.id,
      {
        lockVersion: created.lockVersion,
        priority: ProspectPriority.MEDIUM,
        notes: 'Disposable PG round-trip',
      },
      actor.id,
    );
    expect(updated.lockVersion).toBe(created.lockVersion + 1);
    expect(updated.notes).toBe('Disposable PG round-trip');

    const detail = await service.findDetailById(created.id);
    expect(detail?.id).toBe(created.id);
    expect(detail?.priority).toBe(ProspectPriority.MEDIUM);

    await expect(
      service.updateFromDto(created.id, { lockVersion: created.lockVersion, notes: 'stale' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});