/**
 * PRS-U-P3-010 — contacts/locations sub-resource CRUD against real PostgreSQL.
 */
import { NotFoundException } from '@nestjs/common';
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

describePg('ProspectsService — contacts/locations (disposable PostgreSQL)', () => {
  jest.setTimeout(120_000);

  let prisma: PrismaClient;
  let service: ProspectsService;
  let prospectId: string;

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
    const prospect = await prisma.prospect.create({
      data: {
        companyName: `PG Subres ${ts}`,
        businessType: BusinessType.RENTAL,
        status: ProspectStatus.NEW,
        priority: ProspectPriority.MEDIUM,
      },
    });
    prospectId = prospect.id;
  });

  afterEach(async () => {
    await prisma.prospectContact.deleteMany({ where: { prospectId } });
    await prisma.prospectLocation.deleteMany({ where: { prospectId } });
    await prisma.prospect.deleteMany({ where: { id: prospectId } });
  });

  it('runs contact and location CRUD with primary normalization', async () => {
    const contact = await service.createContactAdmin(prospectId, {
      contactName: 'Ada Lovelace',
      email: 'Ada@Example.COM',
      phone: '+49 30 111',
      isPrimary: true,
    });
    expect(contact.isPrimary).toBe(true);
    const contactRow = await prisma.prospectContact.findUniqueOrThrow({ where: { id: contact.id } });
    expect(contactRow.emailNormalized).toBe('ada@example.com');
    expect(contactRow.phoneNormalized).toBe('+49 30 111');

    const second = await service.createContactAdmin(prospectId, {
      contactName: 'Backup',
      isPrimary: true,
    });
    expect(second.isPrimary).toBe(true);
    const contacts = await service.listContactsAdmin(prospectId);
    expect(contacts.filter((c) => c.isPrimary)).toHaveLength(1);
    expect(contacts.find((c) => c.id === second.id)?.isPrimary).toBe(true);

    await service.updateContactAdmin(prospectId, contact.id, { roleLabel: 'Ops' });
    await service.deleteContactAdmin(prospectId, contact.id);
    expect((await service.listContactsAdmin(prospectId)).some((c) => c.id === contact.id)).toBe(
      false,
    );

    const location = await service.createLocationAdmin(prospectId, {
      city: 'Berlin',
      country: 'de',
      isPrimary: true,
    });
    expect(location.country).toBe('DE');

    const loc2 = await service.createLocationAdmin(prospectId, {
      city: 'Munich',
      country: 'DE',
      isPrimary: true,
    });
    const locations = await service.listLocationsAdmin(prospectId);
    expect(locations.find((l) => l.id === loc2.id)?.isPrimary).toBe(true);

    await service.updateLocationAdmin(prospectId, location.id, { city: 'Potsdam' });
    await service.deleteLocationAdmin(prospectId, location.id);
    expect((await service.listLocationsAdmin(prospectId)).some((l) => l.id === location.id)).toBe(
      false,
    );
  });

  it('blocks sub-resource mutations after soft-archive', async () => {
    await service.deleteAdmin(prospectId, undefined);
    await expect(
      service.createContactAdmin(prospectId, { contactName: 'Late' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});