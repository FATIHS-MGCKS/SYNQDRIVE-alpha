import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { ConfigType } from '@nestjs/config';
import prsAiResearchConfig from '@config/prs-ai-research.config';
import { ProspectAiResearchJobService } from '@modules/prospects/ai-research/prospect-ai-research-job.service';
import type { ProspectAiResearchJobData } from '@modules/prospects/ai-research/prospect-ai-research-job.types';
import { QUEUE_NAMES } from '../queues/queue-names';

@Processor(QUEUE_NAMES.PROSPECTS_AI_RESEARCH, { concurrency: 2 })
@Injectable()
export class ProspectAiResearchProcessor extends WorkerHost {
  private readonly logger = new Logger(ProspectAiResearchProcessor.name);

  constructor(
    private readonly researchJobs: ProspectAiResearchJobService,
    @Inject(prsAiResearchConfig.KEY)
    private readonly config: ConfigType<typeof prsAiResearchConfig>,
  ) {
    super();
  }

  async process(job: Job<ProspectAiResearchJobData>): Promise<void> {
    if (!this.config.workerEnabled) {
      this.logger.debug(`PRS AI research worker disabled — skipping job ${job.id}`);
      return;
    }
    await this.researchJobs.processJob(job.data);
  }
}