import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { Inject } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import prsAiResearchConfig from '@config/prs-ai-research.config';
import { PrismaService } from '@shared/database/prisma.service';
import { PrsAiBudgetService } from '../prs-ai-budget/prs-ai-budget.service';
import { PrsAiBudgetException } from '../prs-ai-budget/prs-ai-budget.errors';
import type { PrsAiOutreachChannel, PrsAiOutreachTemplateKey } from './prospect-ai-research.constants';
import {
  PRS_AI_OUTREACH_ADMISSION_ERROR_CODES,
  PRS_AI_RESEARCH_ADMISSION_ERROR_CODES,
  PRS_AI_RESEARCH_FAILURE_CODES,
} from './prospect-ai-research.constants';
import { buildProspectAiResearchOutreachInputRevision } from './prospect-ai-research-input-revision.util';
import { ProspectAiResearchJobProducerService } from './prospect-ai-research-job.producer.service';
import { ProspectAiResearchBatchAdmissionService } from './prospect-ai-research-batch-admission.service';

export type ProspectAiResearchOutreachDraftAdmissionResult = {
  admissionId: string;
  prospectId: string;
  flow: 'G';
  channel: PrsAiOutreachChannel;
  templateKey: PrsAiOutreachTemplateKey;
  inputRevision: string;
  enqueued: boolean;
  durableJobId: string;
  bullJobId: string;
  code?: string;
  message?: string;
  budgetReservationToken: string | null;
  estimatedReserveEurMicros: string | null;
};

@Injectable()
export class ProspectAiResearchOutreachDraftAdmissionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly budget: PrsAiBudgetService,
    private readonly producer: ProspectAiResearchJobProducerService,
    private readonly batchAdmission: ProspectAiResearchBatchAdmissionService,
    @Inject(prsAiResearchConfig.KEY)
    private readonly config: ConfigType<typeof prsAiResearchConfig>,
  ) {}

  async admitOutreachDraft(input: {
    prospectId: string;
    flow: 'G';
    channel: PrsAiOutreachChannel;
    templateKey: PrsAiOutreachTemplateKey;
    requestedByUserId?: string;
  }): Promise<ProspectAiResearchOutreachDraftAdmissionResult> {
    if (input.flow !== 'G') {
      throw new BadRequestException({
        code: PRS_AI_OUTREACH_ADMISSION_ERROR_CODES.FLOW_MISMATCH,
        message: 'Only flow G outreach draft admission is supported on this route',
      });
    }

    if (!this.config.workerEnabled) {
      throw new ServiceUnavailableException({
        code: PRS_AI_RESEARCH_ADMISSION_ERROR_CODES.WORKER_DISABLED,
        message: 'PRS_AI_RESEARCH_WORKER_ENABLED=false',
      });
    }

    const prospect = await this.prisma.prospect.findUnique({
      where: { id: input.prospectId },
      select: { id: true, archivedAt: true, lockVersion: true },
    });
    if (!prospect) {
      throw new NotFoundException({
        code: PRS_AI_RESEARCH_FAILURE_CODES.PROSPECT_NOT_FOUND,
        message: 'Prospect not found',
      });
    }
    if (prospect.archivedAt) {
      throw new BadRequestException({
        code: PRS_AI_RESEARCH_FAILURE_CODES.PROSPECT_ARCHIVED,
        message: 'Prospect is archived',
      });
    }

    const admissionId = randomUUID();
    const inputRevision = buildProspectAiResearchOutreachInputRevision(
      input.channel,
      input.templateKey,
      prospect.lockVersion,
    );

    let reservationToken: string | null = null;
    let estimatedReserveEurMicros: bigint | null = null;
    let aggregateReservationActive = false;

    try {
      if (this.budget.isLedgerOperational()) {
        estimatedReserveEurMicros = this.config.stubReserveEurMicros;
        reservationToken = `prs-ai-outreach-admit:${admissionId}`;
        try {
          await this.budget.reserveEstimatedCost({
            reservationToken,
            estimatedEurMicros: estimatedReserveEurMicros,
          });
          aggregateReservationActive = true;
        } catch (err) {
          if (err instanceof PrsAiBudgetException) {
            this.batchAdmission.mapBudgetAdmissionError(err);
          }
          throw err;
        }
      }

      const enqueue = await this.producer.enqueue({
        prospectId: input.prospectId,
        flow: 'G',
        inputRevision,
        requestedByUserId: input.requestedByUserId,
      });

      return {
        admissionId,
        prospectId: input.prospectId,
        flow: 'G',
        channel: input.channel,
        templateKey: input.templateKey,
        inputRevision,
        enqueued: enqueue.enqueued,
        durableJobId: enqueue.durableJobId,
        bullJobId: enqueue.bullJobId,
        ...(enqueue.enqueued
          ? {}
          : {
              code: 'AI_RESEARCH_JOB_ALREADY_TERMINAL_OR_DUPLICATE',
              message: 'Job not re-queued (terminal or duplicate)',
            }),
        budgetReservationToken: reservationToken,
        estimatedReserveEurMicros:
          estimatedReserveEurMicros != null ? estimatedReserveEurMicros.toString() : null,
      };
    } finally {
      if (aggregateReservationActive && reservationToken) {
        await this.budget.releaseReservation({ reservationToken }).catch(() => undefined);
      }
    }
  }
}