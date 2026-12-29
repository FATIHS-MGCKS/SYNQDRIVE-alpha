import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { ConfigType } from '@nestjs/config';
import { ProspectAiResearchJobStatus } from '@prisma/client';
import prsAiResearchConfig from '@config/prs-ai-research.config';
import { PrismaService } from '@shared/database/prisma.service';
import { QUEUE_NAMES } from '@workers/queues/queue-names';
import { buildProspectAiResearchBullJobId } from './prospect-ai-research-job-id.util';
import {
  PROSPECT_AI_RESEARCH_JOB_NAME,
  type ProspectAiResearchJobData,
} from './prospect-ai-research-job.types';
import {
  PRS_AI_RESEARCH_FAILURE_CODES,
  type PrsAiResearchFlow,
} from './prospect-ai-research.constants';
import { ProspectAiResearchJobService } from './prospect-ai-research-job.service';

export type EnqueueProspectAiResearchInput = {
  prospectId: string;
  flow: PrsAiResearchFlow;
  inputRevision: string;
  requestedByUserId?: string;
};

@Injectable()
export class ProspectAiResearchJobProducerService {
  private readonly logger = new Logger(ProspectAiResearchJobProducerService.name);

  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(QUEUE_NAMES.PROSPECTS_AI_RESEARCH)
    private readonly queue: Queue<ProspectAiResearchJobData>,
    @Inject(prsAiResearchConfig.KEY)
    private readonly config: ConfigType<typeof prsAiResearchConfig>,
  ) {}

  async enqueue(input: EnqueueProspectAiResearchInput): Promise<{
    bullJobId: string;
    durableJobId: string;
    enqueued: boolean;
  }> {
    if (!this.config.workerEnabled) {
      return { bullJobId: '', durableJobId: '', enqueued: false };
    }

    if (!ProspectAiResearchJobService.isAllowedFlow(input.flow)) {
      throw new Error(PRS_AI_RESEARCH_FAILURE_CODES.INVALID_FLOW);
    }

    const inputRevision = input.inputRevision.trim();
    if (!inputRevision) {
      throw new Error(PRS_AI_RESEARCH_FAILURE_CODES.INVALID_INPUT_REVISION);
    }

    const prospect = await this.prisma.prospect.findUnique({
      where: { id: input.prospectId },
      select: { id: true, archivedAt: true },
    });
    if (!prospect || prospect.archivedAt) {
      throw new Error(
        prospect ? PRS_AI_RESEARCH_FAILURE_CODES.PROSPECT_ARCHIVED : PRS_AI_RESEARCH_FAILURE_CODES.PROSPECT_NOT_FOUND,
      );
    }

    const bullJobId = buildProspectAiResearchBullJobId(
      input.prospectId,
      input.flow,
      inputRevision,
    );

    const durable = await this.prisma.prospectAiResearchJob.upsert({
      where: {
        prospectId_flow_inputRevision: {
          prospectId: input.prospectId,
          flow: input.flow,
          inputRevision,
        },
      },
      create: {
        prospectId: input.prospectId,
        flow: input.flow,
        inputRevision,
        bullJobId,
        status: ProspectAiResearchJobStatus.QUEUED,
        requestedByUserId: input.requestedByUserId,
      },
      update: {
        bullJobId,
        requestedByUserId: input.requestedByUserId ?? undefined,
      },
    });

    if (
      durable.status === ProspectAiResearchJobStatus.FAILED ||
      durable.status === ProspectAiResearchJobStatus.COMPLETED ||
      durable.status === ProspectAiResearchJobStatus.CANCELLED
    ) {
      return { bullJobId, durableJobId: durable.id, enqueued: false };
    }

    const jobData: ProspectAiResearchJobData = {
      durableJobId: durable.id,
      prospectId: input.prospectId,
      flow: input.flow,
      inputRevision,
      requestedByUserId: input.requestedByUserId,
    };

    try {
      await this.queue.add(PROSPECT_AI_RESEARCH_JOB_NAME, jobData, {
        jobId: bullJobId,
        attempts: this.config.jobAttempts,
        removeOnComplete: 100,
        removeOnFail: 200,
      });
    } catch (err) {
      if (ProspectAiResearchJobProducerService.isDuplicateJobError(err)) {
        return { bullJobId, durableJobId: durable.id, enqueued: false };
      }
      this.logger.warn(
        `Failed to enqueue PRS AI research job prospectId=${input.prospectId}: ${
          (err as Error).message
        }`,
      );
      throw err;
    }

    return { bullJobId, durableJobId: durable.id, enqueued: true };
  }

  static isDuplicateJobError(err: unknown): boolean {
    const message = (err as Error)?.message?.toLowerCase() ?? '';
    return message.includes('already exists') || message.includes('jobid already exists');
  }
}