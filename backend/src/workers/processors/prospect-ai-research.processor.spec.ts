import { Job } from 'bullmq';
import { ProspectAiResearchProcessor } from './prospect-ai-research.processor';

describe('ProspectAiResearchProcessor', () => {
  it('skips when worker disabled', async () => {
    const researchJobs = { processJob: jest.fn() };
    const processor = new ProspectAiResearchProcessor(researchJobs as never, {
      workerEnabled: false,
      executionEnabled: false,
      applyEnabled: false,
      jobAttempts: 3,
      stubReserveEurMicros: 1n,
      executionReconcileEurMicros: 1n,
    });
    const job = {
      id: 'j1',
      data: { durableJobId: 'd1', prospectId: 'p1', flow: 'B', inputRevision: 'r1' },
    } as Job;
    await processor.process(job);
    expect(researchJobs.processJob).not.toHaveBeenCalled();
  });

  it('delegates when worker enabled', async () => {
    const data = { durableJobId: 'd1', prospectId: 'p1', flow: 'B', inputRevision: 'r1' };
    const researchJobs = { processJob: jest.fn().mockResolvedValue(undefined) };
    const processor = new ProspectAiResearchProcessor(researchJobs as never, {
      workerEnabled: true,
      executionEnabled: false,
      applyEnabled: false,
      jobAttempts: 3,
      stubReserveEurMicros: 1n,
      executionReconcileEurMicros: 1n,
    });
    await processor.process({ id: 'j1', data } as Job);
    expect(researchJobs.processJob).toHaveBeenCalledWith(data);
  });
});