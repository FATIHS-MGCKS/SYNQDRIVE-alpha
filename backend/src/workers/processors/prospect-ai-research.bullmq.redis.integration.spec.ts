import IORedis from 'ioredis';
import { Queue, QueueEvents, Worker, type Job } from 'bullmq';
import RedisMemoryServer from 'redis-memory-server';

import { ProspectAiResearchProcessor } from './prospect-ai-research.processor';
import { ProspectAiResearchJobService } from '@modules/prospects/ai-research/prospect-ai-research-job.service';
import { ProspectAiResearchJobStatus } from '@prisma/client';
import {
  PRS_AI_RESEARCH_FAILURE_CODES,
  PRS_AI_RESEARCH_EXECUTION_GATE_OFF_DETAIL,
} from '@modules/prospects/ai-research/prospect-ai-research.constants';
import { PROSPECT_AI_RESEARCH_JOB_NAME } from '@modules/prospects/ai-research/prospect-ai-research-job.types';
import { buildProspectAiResearchBullJobId } from '@modules/prospects/ai-research/prospect-ai-research-job-id.util';
import { QUEUE_NAMES } from '../queues/queue-names';

const LIVE = process.env.RUN_BULLMQ_PRS_AI_RESEARCH_INTEGRATION === '1';

(LIVE ? describe : describe.skip)(
  'Prospect AI research — BullMQ + Redis integration',
  () => {
    let memoryServer: RedisMemoryServer;
    let connection: IORedis;
    let queue: Queue;
    let queueEvents: QueueEvents;
    let worker: Worker;
    let processor: ProspectAiResearchProcessor;
    let jobUpdates: Array<Record<string, unknown>>;

    beforeAll(async () => {
      memoryServer = new RedisMemoryServer();
      await memoryServer.start();
      const host = await memoryServer.getHost();
      const port = await memoryServer.getPort();
      connection = new IORedis({ host, port, maxRetriesPerRequest: null });
      await connection.ping();

      jobUpdates = [];
      const prisma = {
        prospectAiResearchJob: {
          findUnique: jest.fn(async ({ where }: { where: { id: string } }) => ({
            id: where.id,
            status: ProspectAiResearchJobStatus.QUEUED,
            reservationToken: null,
            startedAt: null,
          })),
          update: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
            jobUpdates.push(data);
            return data;
          }),
        },
        prospect: {
          findUnique: jest.fn().mockResolvedValue({ id: 'p-int', archivedAt: null }),
        },
      };

      const researchJobs = new ProspectAiResearchJobService(
        prisma as never,
        {
          isLedgerOperational: () => false,
          reserveEstimatedCost: jest.fn(),
          releaseReservation: jest.fn(),
          reconcileActual: jest.fn(),
        } as never,
        {
          execute: jest.fn().mockResolvedValue({ kind: 'execution_disabled' }),
        } as never,
        { stubReserveEurMicros: 1n } as never,
      );

      processor = new ProspectAiResearchProcessor(researchJobs, {
        workerEnabled: true,
        executionEnabled: false,
        applyEnabled: false,
        jobAttempts: 1,
        stubReserveEurMicros: 1n,
        executionReconcileEurMicros: 1n,
      });

      queue = new Queue(QUEUE_NAMES.PROSPECTS_AI_RESEARCH, { connection });
      queueEvents = new QueueEvents(QUEUE_NAMES.PROSPECTS_AI_RESEARCH, { connection });

      worker = new Worker(
        QUEUE_NAMES.PROSPECTS_AI_RESEARCH,
        async (job: Job) => processor.process(job),
        { connection, concurrency: 1 },
      );
    }, 120_000);

    afterAll(async () => {
      await worker?.close();
      await queueEvents?.close();
      await queue?.close();
      await connection?.quit();
      await memoryServer?.stop();
    });

    it('processes job to EXECUTION_GATE_DISABLED terminal when gate off', async () => {
      const flow = 'B';
      const inputRevision = 'integration-rev';
      const bullJobId = buildProspectAiResearchBullJobId('p-int', flow, inputRevision);
      const data = {
        durableJobId: 'durable-int',
        prospectId: 'p-int',
        flow,
        inputRevision,
      };

      const job = await queue.add(PROSPECT_AI_RESEARCH_JOB_NAME, data, { jobId: bullJobId });
      await job.waitUntilFinished(queueEvents, 30_000);

      expect(jobUpdates).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ status: ProspectAiResearchJobStatus.RUNNING }),
          expect.objectContaining({
            status: ProspectAiResearchJobStatus.FAILED,
            failureCode: PRS_AI_RESEARCH_FAILURE_CODES.EXECUTION_GATE_DISABLED,
            failureDetail: PRS_AI_RESEARCH_EXECUTION_GATE_OFF_DETAIL,
          }),
        ]),
      );
    }, 60_000);
  },
);