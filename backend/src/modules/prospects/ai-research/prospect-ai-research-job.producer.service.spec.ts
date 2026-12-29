import { ProspectAiResearchJobStatus } from '@prisma/client';
import { ProspectAiResearchJobProducerService } from './prospect-ai-research-job.producer.service';
import { PROSPECT_AI_RESEARCH_JOB_NAME } from './prospect-ai-research-job.types';

describe('ProspectAiResearchJobProducerService', () => {
  it('no-ops when worker disabled', async () => {
    const queue = { add: jest.fn() };
    const prisma = { prospect: { findUnique: jest.fn() }, prospectAiResearchJob: { upsert: jest.fn() } };
    const producer = new ProspectAiResearchJobProducerService(
      prisma as never,
      queue as never,
      { workerEnabled: false, jobAttempts: 3, stubReserveEurMicros: 1n } as never,
    );
    const result = await producer.enqueue({
      prospectId: 'p1',
      flow: 'B',
      inputRevision: 'rev',
    });
    expect(result.enqueued).toBe(false);
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('enqueues with dedupe jobId when enabled', async () => {
    const queue = { add: jest.fn().mockResolvedValue(undefined) };
    const prisma = {
      prospect: {
        findUnique: jest.fn().mockResolvedValue({ id: 'p1', archivedAt: null }),
      },
      prospectAiResearchJob: {
        upsert: jest.fn().mockResolvedValue({
          id: 'durable-1',
          status: ProspectAiResearchJobStatus.QUEUED,
        }),
      },
    };
    const producer = new ProspectAiResearchJobProducerService(
      prisma as never,
      queue as never,
      { workerEnabled: true, jobAttempts: 3, stubReserveEurMicros: 1n } as never,
    );
    const result = await producer.enqueue({
      prospectId: 'p1',
      flow: 'C',
      inputRevision: 'rev-2',
    });
    expect(result.enqueued).toBe(true);
    expect(queue.add).toHaveBeenCalledWith(
      PROSPECT_AI_RESEARCH_JOB_NAME,
      expect.objectContaining({ prospectId: 'p1', flow: 'C', inputRevision: 'rev-2' }),
      expect.objectContaining({ jobId: expect.stringMatching(/^prs-ai-research-/) }),
    );
  });
});