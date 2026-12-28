import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { ConfigType } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { ProspectGeocodeSource } from '@prisma/client';
import prospectGeocodeConfig from '@config/prospect-geocode.config';
import { PrismaService } from '@shared/database/prisma.service';
import { QUEUE_NAMES } from '@workers/queues/queue-names';
import {
  prospectGeocodeAddressRevision,
  type ProspectGeocodeAddressInput,
} from './prospect-geocode-address.util';
import {
  PROSPECT_GEOCODE_JOB_NAME,
  type ProspectGeocodeJobData,
} from './prospect-geocode-job.types';
import { shouldEnqueueProspectGeocode } from './prospect-geocode.policy';
import { PROSPECT_UNLOCATED_GEOCODE_PENDING } from './prospect-geocode.constants';

@Injectable()
export class ProspectGeocodeJobProducerService {
  private readonly logger = new Logger(ProspectGeocodeJobProducerService.name);

  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(QUEUE_NAMES.PROSPECTS_GEOCODE) private readonly queue: Queue<ProspectGeocodeJobData>,
    @Inject(prospectGeocodeConfig.KEY)
    private readonly config: ConfigType<typeof prospectGeocodeConfig>,
  ) {}

  static buildJobId(prospectId: string, locationId: string, addressRevision: string): string {
    const digest = createHash('sha256')
      .update(`${prospectId}:${locationId}:${addressRevision}`)
      .digest('hex')
      .slice(0, 40);
    return `prs-geocode-${digest}`;
  }

  addressRevisionFrom(input: ProspectGeocodeAddressInput): string {
    return prospectGeocodeAddressRevision(input);
  }

  async enqueueForLocation(prospectId: string, locationId: string): Promise<void> {
    if (!this.config.pipelineEnabled) return;

    const location = await this.prisma.prospectLocation.findFirst({
      where: { id: locationId, prospectId },
    });
    if (!location || !shouldEnqueueProspectGeocode(location)) return;

    const addressRevision = prospectGeocodeAddressRevision(location);
    const jobId = ProspectGeocodeJobProducerService.buildJobId(
      prospectId,
      locationId,
      addressRevision,
    );

    const skipEnqueue = await this.shouldSkipDuplicateGeocodeJob(jobId);
    if (skipEnqueue) return;

    if (location.geocodeSource !== ProspectGeocodeSource.MANUAL_PIN) {
      await this.prisma.prospectLocation.update({
        where: { id: locationId },
        data: {
          latitude: null,
          longitude: null,
          geocodeSource: null,
          geocodeAccuracy: null,
          verifiedAt: null,
          unlocatedReason: PROSPECT_UNLOCATED_GEOCODE_PENDING,
        },
      });
    }

    try {
      await this.queue.add(
        PROSPECT_GEOCODE_JOB_NAME,
        { prospectId, locationId, addressRevision },
        {
          jobId,
          attempts: this.config.jobAttempts,
          removeOnComplete: 100,
          removeOnFail: 200,
        },
      );
    } catch (err) {
      if (ProspectGeocodeJobProducerService.isDuplicateJobError(err)) {
        return;
      }
      this.logger.warn(
        `Failed to enqueue prospect geocode job locationId=${locationId}: ${(err as Error).message}`,
      );
    }
  }

  /** Avoid clearing coordinates when BullMQ already has a runnable or successful job for this revision. */
  private async shouldSkipDuplicateGeocodeJob(jobId: string): Promise<boolean> {
    const existing = await this.queue.getJob(jobId);
    if (!existing) return false;

    const state = await existing.getState();
    if (state === 'completed') return true;
    if (state === 'waiting' || state === 'active' || state === 'delayed' || state === 'prioritized') {
      return true;
    }
    if (state === 'failed') {
      try {
        await existing.remove();
      } catch (err) {
        this.logger.warn(
          `Could not remove failed prospect geocode job ${jobId}: ${(err as Error).message}`,
        );
        return true;
      }
    }
    return false;
  }

  static isDuplicateJobError(err: unknown): boolean {
    const message = (err as Error)?.message?.toLowerCase() ?? '';
    return message.includes('already exists') || message.includes('jobid already exists');
  }

  async enqueuePrimaryLocationForProspect(prospectId: string): Promise<void> {
    if (!this.config.pipelineEnabled) return;

    const primary = await this.prisma.prospectLocation.findFirst({
      where: { prospectId, isPrimary: true },
      orderBy: { updatedAt: 'desc' },
    });
    if (!primary) return;
    await this.enqueueForLocation(prospectId, primary.id);
  }
}