import { ProspectAiResearchJobStatus } from '@prisma/client';
import { ProspectAiResearchJobService } from './prospect-ai-research-job.service';
import {
  PRS_AI_RESEARCH_FAILURE_CODES,
  PRS_AI_RESEARCH_STUB_FAILURE_DETAIL,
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
    };
    const service = new ProspectAiResearchJobService(
      prisma as never,
      budget as never,
      config as never,
    );
    return { service, prisma, budget };
  }

  it('marks PROVIDER_NOT_WIRED terminal stub when prospect valid', async () => {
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
          failureCode: PRS_AI_RESEARCH_FAILURE_CODES.PROVIDER_NOT_WIRED,
          failureDetail: PRS_AI_RESEARCH_STUB_FAILURE_DETAIL,
        }),
      ]),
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