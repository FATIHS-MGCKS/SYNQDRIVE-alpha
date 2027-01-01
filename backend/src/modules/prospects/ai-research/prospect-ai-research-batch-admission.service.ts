import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { Inject } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import prsAiResearchConfig from '@config/prs-ai-research.config';
import { PrismaService } from '@shared/database/prisma.service';
import { PrsAiBudgetService } from '../prs-ai-budget/prs-ai-budget.service';
import {
  PRS_AI_BUDGET_ERROR_CODES,
  PrsAiBudgetException,
} from '../prs-ai-budget/prs-ai-budget.errors';
import { ProspectAiResearchJobProducerService } from './prospect-ai-research-job.producer.service';
import {
  PRS_AI_RESEARCH_ADMISSION_ERROR_CODES,
  PRS_AI_RESEARCH_BATCH_MAX_PROSPECTS,
  PRS_AI_RESEARCH_FAILURE_CODES,
} from './prospect-ai-research.constants';
import { buildProspectAiResearchBatchInputRevision } from './prospect-ai-research-input-revision.util';

export type ProspectAiResearchBatchRowResult = {
  prospectId: string;
  status: 'enqueued' | 'skipped' | 'error';
  durableJobId?: string;
  bullJobId?: string;
  code?: string;
  message?: string;
};

export type ProspectAiResearchBatchAdmissionResult = {
  batchId: string;
  flow: 'H';
  requestedCount: number;
  enqueuedCount: number;
  skippedCount: number;
  errorCount: number;
  rows: ProspectAiResearchBatchRowResult[];
  budgetReservationToken: string | null;
  estimatedReserveEurMicros: string | null;
};

@Injectable()
export class ProspectAiResearchBatchAdmissionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly budget: PrsAiBudgetService,
    private readonly producer: ProspectAiResearchJobProducerService,
    @Inject(prsAiResearchConfig.KEY)
    private readonly config: ConfigType<typeof prsAiResearchConfig>,
  ) {}

  async admitBatch(input: {
    prospectIds: string[];
    requestedByUserId?: string;
  }): Promise<ProspectAiResearchBatchAdmissionResult> {
    if (!this.config.workerEnabled) {
      throw new ServiceUnavailableException({
        code: PRS_AI_RESEARCH_ADMISSION_ERROR_CODES.WORKER_DISABLED,
        message: 'PRS_AI_RESEARCH_WORKER_ENABLED=false',
      });
    }

    const prospectIds = [...new Set(input.prospectIds.map((id) => id.trim()))];
    if (prospectIds.length > PRS_AI_RESEARCH_BATCH_MAX_PROSPECTS) {
      throw new BadRequestException({
        code: PRS_AI_RESEARCH_ADMISSION_ERROR_CODES.BATCH_SIZE_EXCEEDED,
        message: `Batch exceeds maximum of ${PRS_AI_RESEARCH_BATCH_MAX_PROSPECTS} prospects`,
        max: PRS_AI_RESEARCH_BATCH_MAX_PROSPECTS,
        received: prospectIds.length,
      });
    }

    const batchId = randomUUID();
    const flow = 'H' as const;
    const rows: ProspectAiResearchBatchRowResult[] = [];
    let reservationToken: string | null = null;
    let estimatedReserveEurMicros: bigint | null = null;
    let aggregateReservationActive = false;

    try {
      if (this.budget.isLedgerOperational()) {
        estimatedReserveEurMicros =
          BigInt(prospectIds.length) * this.config.stubReserveEurMicros;
        reservationToken = `prs-ai-batch-admit:${batchId}`;
        try {
          await this.budget.reserveEstimatedCost({
            reservationToken,
            estimatedEurMicros: estimatedReserveEurMicros,
          });
          aggregateReservationActive = true;
        } catch (err) {
          if (err instanceof PrsAiBudgetException) {
            this.mapBudgetAdmissionError(err);
          }
          throw err;
        }
      }

      const prospects = await this.prisma.prospect.findMany({
        where: { id: { in: prospectIds } },
        select: { id: true, archivedAt: true, lockVersion: true },
      });
      const byId = new Map(prospects.map((p) => [p.id, p]));

      for (const prospectId of prospectIds) {
        const prospect = byId.get(prospectId);
        if (!prospect) {
          rows.push({
            prospectId,
            status: 'error',
            code: PRS_AI_RESEARCH_ADMISSION_ERROR_CODES.PROSPECT_REQUIRED,
            message: 'Prospect not found',
          });
          continue;
        }
        if (prospect.archivedAt) {
          rows.push({
            prospectId,
            status: 'error',
            code: PRS_AI_RESEARCH_FAILURE_CODES.PROSPECT_ARCHIVED,
            message: 'Prospect is archived',
          });
          continue;
        }

        const inputRevision = buildProspectAiResearchBatchInputRevision(
          batchId,
          prospect.lockVersion,
        );

        try {
          const enqueue = await this.producer.enqueue({
            prospectId,
            flow,
            inputRevision,
            requestedByUserId: input.requestedByUserId,
          });
          rows.push({
            prospectId,
            status: enqueue.enqueued ? 'enqueued' : 'skipped',
            durableJobId: enqueue.durableJobId || undefined,
            bullJobId: enqueue.bullJobId || undefined,
            ...(enqueue.enqueued
              ? {}
              : {
                  code: 'AI_RESEARCH_JOB_ALREADY_TERMINAL_OR_DUPLICATE',
                  message: 'Job not re-queued (terminal or duplicate)',
                }),
          });
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          rows.push({
            prospectId,
            status: 'error',
            code: PRS_AI_RESEARCH_FAILURE_CODES.INVALID_INPUT_REVISION,
            message,
          });
        }
      }
    } finally {
      if (aggregateReservationActive && reservationToken) {
        await this.budget.releaseReservation({ reservationToken }).catch(() => undefined);
      }
    }

    const enqueuedCount = rows.filter((r) => r.status === 'enqueued').length;
    const skippedCount = rows.filter((r) => r.status === 'skipped').length;
    const errorCount = rows.filter((r) => r.status === 'error').length;

    return {
      batchId,
      flow,
      requestedCount: prospectIds.length,
      enqueuedCount,
      skippedCount,
      errorCount,
      rows,
      budgetReservationToken: reservationToken,
      estimatedReserveEurMicros:
        estimatedReserveEurMicros != null ? estimatedReserveEurMicros.toString() : null,
    };
  }

  mapBudgetAdmissionError(err: PrsAiBudgetException): never {
    if (err.code === PRS_AI_BUDGET_ERROR_CODES.AI_BUDGET_DISABLED) {
      throw new ServiceUnavailableException({
        code: PRS_AI_BUDGET_ERROR_CODES.AI_BUDGET_DISABLED,
        message: err.message,
      });
    }
    throw new BadRequestException({
      code: PRS_AI_BUDGET_ERROR_CODES.PRS_BUDGET_EXHAUSTED,
      message: err.message,
    });
  }
}