/**
 * PRS-U-P6-007 — lifecycle FSM + transition history against real PostgreSQL.
 */
import { ConflictException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { BusinessType, PrismaClient, ProspectStatus } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import {
  assertProspectsDisposablePg,
  isProspectsP3PostgresIntegrationEnabled,
} from './testing/prospects-disposable-pg.helper';
import { ProspectLifecycleService } from './lifecycle/prospect-lifecycle.service';
import { ProspectLeadScoreService } from './lead-score/prospect-lead-score.service';
import { prospectLeadScoreServiceTestingStub } from './lead-score/prospect-lead-score.service.testing.stub';

const describePg = isProspectsP3PostgresIntegrationEnabled() ? describe : describe.skip;

describePg('ProspectLifecycleService — transitions (disposable PostgreSQL)', () => {
  jest.setTimeout(120_000);

  let prisma: PrismaClient;
  let service: ProspectLifecycleService;
  const prospectIds: string[] = [];

  beforeAll(async () => {
    assertProspectsDisposablePg();
    prisma = new PrismaClient();
    await prisma.$connect();
    const moduleRef = await Test.createTestingModule({
      providers: [
        ProspectLifecycleService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: ProspectLeadScoreService,
          useValue: prospectLeadScoreServiceTestingStub(),
        },
      ],
    }).compile();
    service = moduleRef.get(ProspectLifecycleService);
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  afterEach(async () => {
    for (const prospectId of prospectIds.splice(0)) {
      await prisma.prospectLifecycleTransition.deleteMany({ where: { prospectId } });
      await prisma.prospect.deleteMany({ where: { id: prospectId } });
    }
  });

  it('persists transition history and rejects invalid edges', async () => {
    const ts = Date.now();
    const prospect = await prisma.prospect.create({
      data: {
        companyName: `PG Lifecycle ${ts}`,
        businessType: BusinessType.FLEET,
        status: ProspectStatus.NEW,
      },
    });
    prospectIds.push(prospect.id);

    const detail = await service.transitionAdmin(prospect.id, {
      toStatus: ProspectStatus.CONTACTED,
    });
    expect(detail.status).toBe(ProspectStatus.CONTACTED);

    const history = await service.listTransitionsAdmin(prospect.id, { limit: 10 });
    expect(history.items).toHaveLength(1);
    expect(history.items[0].fromStatus).toBe(ProspectStatus.NEW);
    expect(history.items[0].toStatus).toBe(ProspectStatus.CONTACTED);

    await expect(
      service.transitionAdmin(prospect.id, { toStatus: ProspectStatus.CONVERTED }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});