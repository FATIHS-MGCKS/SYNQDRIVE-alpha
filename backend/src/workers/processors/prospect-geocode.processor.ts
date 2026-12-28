import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { ConfigType } from '@nestjs/config';
import prospectGeocodeConfig from '@config/prospect-geocode.config';
import { ProspectGeocodeService } from '@modules/prospects/geocode/prospect-geocode.service';
import type { ProspectGeocodeJobData } from '@modules/prospects/geocode/prospect-geocode-job.types';
import { QUEUE_NAMES } from '../queues/queue-names';

@Processor(QUEUE_NAMES.PROSPECTS_GEOCODE, { concurrency: 2 })
@Injectable()
export class ProspectGeocodeProcessor extends WorkerHost {
  private readonly logger = new Logger(ProspectGeocodeProcessor.name);

  constructor(
    private readonly geocode: ProspectGeocodeService,
    @Inject(prospectGeocodeConfig.KEY)
    private readonly config: ConfigType<typeof prospectGeocodeConfig>,
  ) {
    super();
  }

  async process(job: Job<ProspectGeocodeJobData>): Promise<void> {
    if (!this.config.pipelineEnabled) {
      this.logger.debug(`Prospect geocode pipeline disabled — skipping job ${job.id}`);
      return;
    }
    await this.geocode.processJob(job.data);
  }
}