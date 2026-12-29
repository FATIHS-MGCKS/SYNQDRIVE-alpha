/**
 * PRS-U-P6-001 — durable PRS AI budget ledger (disposable PG).
 */
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { PrsAiBudgetService } from './prs-ai-budget.service';
import {
  assertProspectsDisposablePg,
  isProspectsP3PostgresIntegrationEnabled,
} from '../testing/prospects-disposable-pg.helper';

const enabledConfig = {
  namespace: 'prs_acquisition',
  ledgerEnabled: true,
  monthlyBudgetEurMicros: 30_000_000n,
  warningThresholdPercent: 80,
  warningThresholdEurMicros: 24_000_000n,
  admissionLimitPercent: 100,
  admissionLimitEurMicros: 30_000_000n,
  redisLockTtlMs: 15_000,
};

const redisStub = {
  set: jest.fn().mockResolvedValue('OK'),
  eval: jest.fn().mockResolvedValue(1),
};

const describePg = isProspectsP3PostgresIntegrationEnabled() ? describe : describe.skip;

describePg('PrsAiBudgetService (disposable PostgreSQL)', () => {
  jest.setTimeout(120_000);

  let prisma: PrismaClient;
  let service: PrsAiBudgetService;

  beforeAll(async () => {
    assertProspectsDisposablePg();
    prisma = new PrismaClient();
    await prisma.$connect();
    service = new PrsAiBudgetService(
      enabledConfig as never,
      prisma as unknown as PrismaService,
      redisStub as never,
    );
    await Test.createTestingModule({
      providers: [{ provide: PrismaService, useValue: prisma }],
    }).compile();
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  afterEach(async () => {
    await prisma.prsAiBudgetReservation.deleteMany();
    await prisma.prsAiBudgetPeriod.deleteMany();
  });

  it('reserve → reconcile updates consumed and clears reserved', async () => {
    const reserved = await service.reserveEstimatedCost({
      reservationToken: 'integration-reserve-1',
      estimatedEurMicros: 5_000_000n,
    });
    expect(reserved.status).toBe('ACTIVE');

    await service.reconcileActual({
      reservationToken: 'integration-reserve-1',
      actualEurMicros: 4_500_000n,
    });

    const status = await service.getPeriodStatus();
    expect(status.consumedEurMicros).toBe('4500000');
    expect(status.reservedEurMicros).toBe('0');
  });

  it('release returns reserved headroom without consuming', async () => {
    await service.reserveEstimatedCost({
      reservationToken: 'integration-release-1',
      estimatedEurMicros: 3_000_000n,
    });
    await service.releaseReservation({ reservationToken: 'integration-release-1' });
    const status = await service.getPeriodStatus();
    expect(status.consumedEurMicros).toBe('0');
    expect(status.reservedEurMicros).toBe('0');
  });
});