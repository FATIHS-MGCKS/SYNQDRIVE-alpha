import { ProspectAiResearchJobStatus } from '@prisma/client';
import { ProspectAiResearchJobService } from './prospect-ai-research-job.service';
import {
  PRS_AI_RESEARCH_FAILURE_CODES,
  PRS_AI_RESEARCH_EXECUTION_GATE_OFF_DETAIL,
} from './prospect-ai-research.constants';

describe('ProspectAiResearchJobService', () => {
  const config = { stubReserveEurMicros: 1n };

  function buildService(mocks: {
    jobRow?: Record<string, unknown>;
    prospect?: { id: string; archivedAt: Date | null } | null;
    budgetOperational?: boolean;
  }) {
    const prisma = {
      prospectAiResearchJob: {
        findUnique: jest.fn().mockResolvedValue(mocks.jobRow),
        update: jest.fn().mockResolvedValue({}),
      },
      prospect: {
        findUnique: jest.fn().mockResolvedValue(
          mocks.prospect === undefined
            ? { id: 'p1', archivedAt: null }
            : mocks.prospect,
        ),
      },
    };
    const budget = {
      isLedgerOperational: jest.fn().mockReturnValue(mocks.budgetOperational ?? false),
      reserveEstimatedCost: jest.fn(),
      releaseReservation: jest.fn().mockResolvedValue(undefined),
      reconcileActual: jest.fn().mockResolvedValue(undefined),
    };
    const execution = {
      execute: jest.fn().mockResolvedValue({ kind: 'execution_disabled' }),
    };
    const service = new ProspectAiResearchJobService(
      prisma as never,
      budget as never,
      execution as never,
      config as never,
    );
    return { service, prisma, budget, execution };
  }

  it('marks EXECUTION_GATE_DISABLED terminal when execution gate off', async () => {
    const jobRow = {
      id: 'job-1',
      status: ProspectAiResearchJobStatus.QUEUED,
      reservationToken: null,
      startedAt: null,
    };
    const { service, prisma } = buildService({ jobRow });
    await service.processJob({
      durableJobId: 'job-1',
      prospectId: 'p1',
      flow: 'B',
      inputRevision: 'rev-1',
    });

    const updates = prisma.prospectAiResearchJob.update.mock.calls.map((c) => c[0].data);
    expect(updates).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ status: ProspectAiResearchJobStatus.RUNNING }),
        expect.objectContaining({
          status: ProspectAiResearchJobStatus.FAILED,
          failureCode: PRS_AI_RESEARCH_FAILURE_CODES.EXECUTION_GATE_DISABLED,
          failureDetail: PRS_AI_RESEARCH_EXECUTION_GATE_OFF_DETAIL,
        }),
      ]),
    );
  });

  it('marks REVIEW_REQUIRED and reconciles budget when execution returns proposal', async () => {
    const jobRow = {
      id: 'job-1',
      status: ProspectAiResearchJobStatus.QUEUED,
      reservationToken: 'tok-1',
      startedAt: null,
    };
    const proposal = {
      schemaVersion: 1 as const,
      prospectId: 'p1',
      flow: 'B' as const,
      inputRevision: 'rev-1',
      summary: 'ok',
      fieldProposals: [],
      unresolvedFlags: [],
    };
    const { service, prisma, budget, execution } = buildService({
      jobRow,
      budgetOperational: true,
    });
    execution.execute.mockResolvedValue({
      kind: 'proposal_ready',
      proposal,
      reconcileEurMicros: 1n,
    });

    await service.processJob({
      durableJobId: 'job-1',
      prospectId: 'p1',
      flow: 'B',
      inputRevision: 'rev-1',
    });

    expect(budget.reconcileActual).toHaveBeenCalledWith({
      reservationToken: 'tok-1',
      actualEurMicros: 1n,
    });
    expect(prisma.prospectAiResearchJob.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: ProspectAiResearchJobStatus.REVIEW_REQUIRED,
          failureCode: null,
        }),
      }),
    );
  });

  it('fails closed when prospect missing', async () => {
    const jobRow = {
      id: 'job-1',
      status: ProspectAiResearchJobStatus.QUEUED,
      reservationToken: null,
      startedAt: null,
    };
    const { service, prisma } = buildService({ jobRow, prospect: null });
    await service.processJob({
      durableJobId: 'job-1',
      prospectId: 'missing',
      flow: 'B',
      inputRevision: 'rev-1',
    });
    expect(prisma.prospectAiResearchJob.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          failureCode: PRS_AI_RESEARCH_FAILURE_CODES.PROSPECT_NOT_FOUND,
        }),
      }),
    );
  });
});