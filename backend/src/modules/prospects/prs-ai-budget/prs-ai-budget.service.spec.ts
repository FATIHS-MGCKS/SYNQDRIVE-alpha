import { PrsAiBudgetService } from './prs-ai-budget.service';
import {
  PRS_AI_BUDGET_ERROR_CODES,
  PrsAiBudgetException,
} from './prs-ai-budget.errors';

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

function buildService(overrides?: {
  config?: Partial<typeof enabledConfig>;
  prisma?: Record<string, unknown>;
  redis?: { set: jest.Mock; eval: jest.Mock };
}) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const prisma: any = {
    prsAiBudgetPeriod: {
      findUnique: jest.fn().mockResolvedValue(null),
      upsert: jest.fn().mockResolvedValue({
        id: 'period-1',
        reservedEurMicros: 0n,
        consumedEurMicros: 0n,
        version: 0,
      }),
      update: jest.fn().mockResolvedValue({}),
    },
    prsAiBudgetReservation: {
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({
        reservationToken: 'tok-1',
        periodId: 'period-1',
        status: 'ACTIVE',
        estimatedEurMicros: 1_000_000n,
        consumedEurMicros: 0n,
      }),
      update: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<unknown>) =>
    fn(prisma),
  );
  Object.assign(prisma, overrides?.prisma ?? {});
  const redis = overrides?.redis ?? {
    set: jest.fn().mockResolvedValue('OK'),
    eval: jest.fn().mockResolvedValue(1),
  };
  const service = new PrsAiBudgetService(
    { ...enabledConfig, ...(overrides?.config ?? {}) } as never,
    prisma as never,
    redis as never,
  );
  return { service, prisma, redis };
}

describe('PrsAiBudgetService', () => {
  it('fail-closed when ledger disabled', async () => {
    const { service } = buildService({
      config: { ledgerEnabled: false },
    });
    await expect(
      service.reserveEstimatedCost({
        reservationToken: 'tok',
        estimatedEurMicros: 1n,
      }),
    ).rejects.toMatchObject({
      code: PRS_AI_BUDGET_ERROR_CODES.AI_BUDGET_DISABLED,
    });
  });

  it('rejects reservation above admission limit', async () => {
    const { service, prisma } = buildService();
    prisma.prsAiBudgetPeriod.upsert.mockResolvedValue({
      id: 'period-1',
      reservedEurMicros: 29_000_000n,
      consumedEurMicros: 0n,
      version: 0,
    });

    await expect(
      service.reserveEstimatedCost({
        reservationToken: 'tok',
        estimatedEurMicros: 2_000_000n,
      }),
    ).rejects.toBeInstanceOf(PrsAiBudgetException);
  });

  it('returns idempotent replay for duplicate token', async () => {
    const { service, prisma } = buildService();
    prisma.prsAiBudgetReservation.findUnique.mockResolvedValue({
      reservationToken: 'tok-dup',
      periodId: 'period-1',
      status: 'ACTIVE',
      estimatedEurMicros: 1_000_000n,
      consumedEurMicros: 0n,
    });
    const result = await service.reserveEstimatedCost({
      reservationToken: 'tok-dup',
      estimatedEurMicros: 1_000_000n,
    });
    expect(result.idempotentReplay).toBe(true);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('reports warning threshold in period status', async () => {
    const { service, prisma } = buildService();
    prisma.prsAiBudgetPeriod.findUnique.mockResolvedValue({
      consumedEurMicros: 20_000_000n,
      reservedEurMicros: 5_000_000n,
    });
    const status = await service.getPeriodStatus(new Date('2026-01-15T12:00:00Z'));
    expect(status.ledgerEnabled).toBe(true);
    expect(status.atWarningThreshold).toBe(true);
    expect(status.admissionBlocked).toBe(false);
  });
});