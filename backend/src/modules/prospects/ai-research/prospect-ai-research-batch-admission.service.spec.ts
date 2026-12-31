import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { ProspectAiResearchBatchAdmissionService } from './prospect-ai-research-batch-admission.service';
import { PrsAiBudgetException, PRS_AI_BUDGET_ERROR_CODES } from '../prs-ai-budget/prs-ai-budget.errors';
import {
  PRS_AI_RESEARCH_ADMISSION_ERROR_CODES,
  PRS_AI_RESEARCH_BATCH_MAX_PROSPECTS,
} from './prospect-ai-research.constants';

describe('ProspectAiResearchBatchAdmissionService', () => {
  const p1 = '11111111-1111-4111-8111-111111111111';
  const p2 = '22222222-2222-4222-8222-222222222222';

  function build(overrides?: {
    workerEnabled?: boolean;
    ledgerOperational?: boolean;
    producer?: { enqueue: jest.Mock };
    prisma?: { prospect: { findMany: jest.Mock } };
    budget?: {
      isLedgerOperational: jest.Mock;
      reserveEstimatedCost: jest.Mock;
      releaseReservation: jest.Mock;
    };
  }) {
    const producer = overrides?.producer ?? {
      enqueue: jest.fn().mockResolvedValue({
        bullJobId: 'bull-1',
        durableJobId: 'dur-1',
        enqueued: true,
      }),
    };
    const budget = overrides?.budget ?? {
      isLedgerOperational: jest.fn().mockReturnValue(overrides?.ledgerOperational ?? false),
      reserveEstimatedCost: jest.fn().mockResolvedValue({ reservationToken: 'tok' }),
      releaseReservation: jest.fn().mockResolvedValue({}),
    };
    const prisma = overrides?.prisma ?? {
      prospect: {
        findMany: jest.fn().mockResolvedValue([
          { id: p1, archivedAt: null, lockVersion: 3 },
          { id: p2, archivedAt: null, lockVersion: 1 },
        ]),
      },
    };

    const service = new ProspectAiResearchBatchAdmissionService(
      prisma as never,
      budget as never,
      producer as never,
      {
        workerEnabled: overrides?.workerEnabled ?? true,
        stubReserveEurMicros: 2n,
      } as never,
    );
    return { service, producer, budget, prisma };
  }

  it('rejects batch over PRS-OP-005 cap', async () => {
    const { service } = build();
    const ids = Array.from({ length: PRS_AI_RESEARCH_BATCH_MAX_PROSPECTS + 1 }, (_, i) =>
      `${String(i).padStart(8, '0')}-0000-0000-0000-000000000001`,
    );
    await expect(service.admitBatch({ prospectIds: ids })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(service.admitBatch({ prospectIds: ids })).rejects.toMatchObject({
      response: { code: PRS_AI_RESEARCH_ADMISSION_ERROR_CODES.BATCH_SIZE_EXCEEDED },
    });
  });

  it('fails closed when worker gate is off', async () => {
    const { service } = build({ workerEnabled: false });
    await expect(service.admitBatch({ prospectIds: [p1] })).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('reserves aggregate budget then releases after enqueue', async () => {
    const { service, budget, producer } = build({ ledgerOperational: true });
    const result = await service.admitBatch({ prospectIds: [p1, p2] });

    expect(budget.reserveEstimatedCost).toHaveBeenCalledWith(
      expect.objectContaining({ estimatedEurMicros: 4n }),
    );
    expect(budget.releaseReservation).toHaveBeenCalled();
    expect(producer.enqueue).toHaveBeenCalledTimes(2);
    expect(result.enqueuedCount).toBe(2);
    expect(result.flow).toBe('H');
  });

  it('maps budget exhaustion to PRS_BUDGET_EXHAUSTED', async () => {
    const { service, budget } = build({ ledgerOperational: true });
    budget.reserveEstimatedCost.mockRejectedValue(
      new PrsAiBudgetException(PRS_AI_BUDGET_ERROR_CODES.PRS_BUDGET_EXHAUSTED),
    );
    await expect(service.admitBatch({ prospectIds: [p1] })).rejects.toMatchObject({
      response: { code: PRS_AI_BUDGET_ERROR_CODES.PRS_BUDGET_EXHAUSTED },
    });
    expect(budget.releaseReservation).not.toHaveBeenCalled();
  });

  it('returns per-row PROSPECT_REQUIRED for unknown ids', async () => {
    const { service, prisma } = build();
    prisma.prospect.findMany.mockResolvedValue([{ id: p1, archivedAt: null, lockVersion: 0 }]);
    const missing = '99999999-9999-4999-8999-999999999999';
    const result = await service.admitBatch({ prospectIds: [p1, missing] });
    expect(result.errorCount).toBe(1);
    expect(result.rows.find((r) => r.prospectId === missing)?.code).toBe(
      PRS_AI_RESEARCH_ADMISSION_ERROR_CODES.PROSPECT_REQUIRED,
    );
  });
});