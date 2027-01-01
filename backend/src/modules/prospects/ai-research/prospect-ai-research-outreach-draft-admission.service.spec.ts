import { ProspectAiResearchOutreachDraftAdmissionService } from './prospect-ai-research-outreach-draft-admission.service';
import { PrsAiBudgetException } from '../prs-ai-budget/prs-ai-budget.errors';
import { PRS_AI_BUDGET_ERROR_CODES } from '../prs-ai-budget/prs-ai-budget.errors';

describe('ProspectAiResearchOutreachDraftAdmissionService', () => {
  const prospectId = '11111111-1111-4111-8111-111111111111';

  function build(input?: {
    producer?: { enqueue: jest.Mock };
    budget?: {
      isLedgerOperational: jest.Mock;
      reserveEstimatedCost: jest.Mock;
      releaseReservation: jest.Mock;
    };
    workerEnabled?: boolean;
  }) {
    const producer = input?.producer ?? {
      enqueue: jest.fn().mockResolvedValue({
        durableJobId: 'job-1',
        bullJobId: 'bull-1',
        enqueued: true,
      }),
    };
    const budget = input?.budget ?? {
      isLedgerOperational: jest.fn().mockReturnValue(false),
      reserveEstimatedCost: jest.fn(),
      releaseReservation: jest.fn().mockResolvedValue(undefined),
    };
    const prisma = {
      prospect: {
        findUnique: jest.fn().mockResolvedValue({
          id: prospectId,
          archivedAt: null,
          lockVersion: 3,
        }),
      },
    };
    const batchAdmission = {
      mapBudgetAdmissionError: jest.fn((err: PrsAiBudgetException) => {
        throw err;
      }),
    };
    const config = {
      workerEnabled: input?.workerEnabled ?? true,
      stubReserveEurMicros: 50_000n,
    };
    const service = new ProspectAiResearchOutreachDraftAdmissionService(
      prisma as never,
      budget as never,
      producer as never,
      batchAdmission as never,
      config as never,
    );
    return { service, producer, budget, prisma };
  }

  it('enqueues flow G with stable input revision', async () => {
    const { service, producer } = build();
    const result = await service.admitOutreachDraft({
      prospectId,
      flow: 'G',
      channel: 'email',
      templateKey: 'intro',
    });
    expect(result.flow).toBe('G');
    expect(result.enqueued).toBe(true);
    expect(result.inputRevision).toBe('G-outreach:email:intro:lv3');
    expect(producer.enqueue).toHaveBeenCalledWith(
      expect.objectContaining({
        prospectId,
        flow: 'G',
        inputRevision: 'G-outreach:email:intro:lv3',
      }),
    );
  });

  it('reserves and releases budget when ledger operational', async () => {
    const budget = {
      isLedgerOperational: jest.fn().mockReturnValue(true),
      reserveEstimatedCost: jest.fn().mockResolvedValue(undefined),
      releaseReservation: jest.fn().mockResolvedValue(undefined),
    };
    const { service } = build({ budget });
    await service.admitOutreachDraft({
      prospectId,
      flow: 'G',
      channel: 'linkedin',
      templateKey: 'follow_up',
    });
    expect(budget.reserveEstimatedCost).toHaveBeenCalled();
    expect(budget.releaseReservation).toHaveBeenCalled();
  });

  it('propagates budget exhaustion via batch admission mapper', async () => {
    const budget = {
      isLedgerOperational: jest.fn().mockReturnValue(true),
      reserveEstimatedCost: jest.fn().mockRejectedValue(
        new PrsAiBudgetException(PRS_AI_BUDGET_ERROR_CODES.PRS_BUDGET_EXHAUSTED, 'exhausted'),
      ),
      releaseReservation: jest.fn(),
    };
    const { service } = build({ budget });
    await expect(
      service.admitOutreachDraft({
        prospectId,
        flow: 'G',
        channel: 'email',
        templateKey: 'intro',
      }),
    ).rejects.toThrow(PrsAiBudgetException);
  });
});