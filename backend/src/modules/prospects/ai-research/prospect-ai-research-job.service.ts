import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { ProspectAiResearchJobStatus } from '@prisma/client';
import prsAiResearchConfig from '@config/prs-ai-research.config';
import { PrismaService } from '@shared/database/prisma.service';
import { PrsAiBudgetService } from '../prs-ai-budget/prs-ai-budget.service';
import { PrsAiBudgetException } from '../prs-ai-budget/prs-ai-budget.errors';
import {
  PRS_AI_RESEARCH_FAILURE_CODES,
  PRS_AI_RESEARCH_FLOWS,
  PRS_AI_RESEARCH_STUB_FAILURE_DETAIL,
  type PrsAiResearchFlow,
} from './prospect-ai-research.constants';
import type { ProspectAiResearchJobData } from './prospect-ai-research-job.types';

@Injectable()
export class ProspectAiResearchJobService {
  private readonly logger = new Logger(ProspectAiResearchJobService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly budget: PrsAiBudgetService,
    @Inject(prsAiResearchConfig.KEY)
    private readonly config: ConfigType<typeof prsAiResearchConfig>,
  ) {}

  static isAllowedFlow(flow: string): flow is PrsAiResearchFlow {
    return (PRS_AI_RESEARCH_FLOWS as readonly string[]).includes(flow);
  }

  async processJob(data: ProspectAiResearchJobData): Promise<void> {
    const row = await this.prisma.prospectAiResearchJob.findUnique({
      where: { id: data.durableJobId },
    });
    if (!row) {
      this.logger.warn(`Missing durable AI research job id=${data.durableJobId}`);
      return;
    }

    if (
      row.status === ProspectAiResearchJobStatus.FAILED ||
      row.status === ProspectAiResearchJobStatus.COMPLETED ||
      row.status === ProspectAiResearchJobStatus.CANCELLED
    ) {
      return;
    }

    const prospect = await this.prisma.prospect.findUnique({
      where: { id: data.prospectId },
      select: { id: true, archivedAt: true },
    });

    if (!prospect) {
      await this.markTerminal(row.id, {
        status: ProspectAiResearchJobStatus.FAILED,
        failureCode: PRS_AI_RESEARCH_FAILURE_CODES.PROSPECT_NOT_FOUND,
        failureDetail: `prospectId=${data.prospectId}`,
        reservationToken: row.reservationToken,
      });
      return;
    }

    if (prospect.archivedAt) {
      await this.markTerminal(row.id, {
        status: ProspectAiResearchJobStatus.FAILED,
        failureCode: PRS_AI_RESEARCH_FAILURE_CODES.PROSPECT_ARCHIVED,
        failureDetail: `prospectId=${data.prospectId}`,
        reservationToken: row.reservationToken,
      });
      return;
    }

    if (!ProspectAiResearchJobService.isAllowedFlow(data.flow)) {
      await this.markTerminal(row.id, {
        status: ProspectAiResearchJobStatus.FAILED,
        failureCode: PRS_AI_RESEARCH_FAILURE_CODES.INVALID_FLOW,
        failureDetail: data.flow,
        reservationToken: row.reservationToken,
      });
      return;
    }

    if (!data.inputRevision.trim()) {
      await this.markTerminal(row.id, {
        status: ProspectAiResearchJobStatus.FAILED,
        failureCode: PRS_AI_RESEARCH_FAILURE_CODES.INVALID_INPUT_REVISION,
        failureDetail: 'empty',
        reservationToken: row.reservationToken,
      });
      return;
    }

    await this.prisma.prospectAiResearchJob.update({
      where: { id: row.id },
      data: {
        status: ProspectAiResearchJobStatus.RUNNING,
        startedAt: row.startedAt ?? new Date(),
      },
    });

    let reservationToken = row.reservationToken;
    if (this.budget.isLedgerOperational() && !reservationToken) {
      reservationToken = `prs-ai-research:${row.id}`;
      try {
        await this.budget.reserveEstimatedCost({
          reservationToken,
          estimatedEurMicros: this.config.stubReserveEurMicros,
        });
        await this.prisma.prospectAiResearchJob.update({
          where: { id: row.id },
          data: { reservationToken },
        });
      } catch (err) {
        if (err instanceof PrsAiBudgetException) {
          await this.markTerminal(row.id, {
            status: ProspectAiResearchJobStatus.FAILED,
            failureCode: PRS_AI_RESEARCH_FAILURE_CODES.BUDGET_ADMISSION_BLOCKED,
            failureDetail: err.message,
            reservationToken: undefined,
          });
          return;
        }
        throw err;
      }
    }

    await this.markTerminal(row.id, {
      status: ProspectAiResearchJobStatus.FAILED,
      failureCode: PRS_AI_RESEARCH_FAILURE_CODES.PROVIDER_NOT_WIRED,
      failureDetail: PRS_AI_RESEARCH_STUB_FAILURE_DETAIL,
      reservationToken,
    });
  }

  private async markTerminal(
    id: string,
    input: {
      status: ProspectAiResearchJobStatus;
      failureCode: string;
      failureDetail: string;
      reservationToken?: string | null;
    },
  ): Promise<void> {
    const finishedAt = new Date();
    await this.prisma.prospectAiResearchJob.update({
      where: { id },
      data: {
        status: input.status,
        failureCode: input.failureCode,
        failureDetail: input.failureDetail,
        finishedAt,
      },
    });

    if (input.reservationToken && this.budget.isLedgerOperational()) {
      try {
        await this.budget.releaseReservation({
          reservationToken: input.reservationToken,
        });
      } catch (err) {
        this.logger.warn(
          `Failed to release PRS AI budget stub reservation jobId=${id}: ${
            err instanceof Error ? err.message : String(err)
          }`,
        );
      }
    }
  }
}