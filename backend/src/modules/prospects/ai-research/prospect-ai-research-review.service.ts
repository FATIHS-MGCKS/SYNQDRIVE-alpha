import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { ProspectAiResearchJobStatus } from '@prisma/client';
import prsAiResearchConfig from '@config/prs-ai-research.config';
import { PrismaService } from '@shared/database/prisma.service';
import {
  PRS_AI_RESEARCH_APPLY_GATE_OFF_DETAIL,
  PRS_AI_RESEARCH_FAILURE_CODES,
} from './prospect-ai-research.constants';
import { parseProspectAiResearchProposalV1 } from './prospect-ai-research-proposal.util';
import type {
  ProspectAiResearchJobDetailDto,
  ProspectAiResearchJobSummaryDto,
  ProspectAiResearchRejectResponse,
} from './prospect-ai-research-apply.types';

@Injectable()
export class ProspectAiResearchReviewService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(prsAiResearchConfig.KEY)
    private readonly config: ConfigType<typeof prsAiResearchConfig>,
  ) {}

  assertApplySurfaceEnabled(): void {
    if (!this.config.applyEnabled) {
      throw new ForbiddenException({
        code: PRS_AI_RESEARCH_FAILURE_CODES.APPLY_GATE_DISABLED,
        message: PRS_AI_RESEARCH_APPLY_GATE_OFF_DETAIL,
      });
    }
  }

  async listReviewRequired(input?: {
    prospectId?: string;
    limit?: number;
  }): Promise<ProspectAiResearchJobSummaryDto[]> {
    this.assertApplySurfaceEnabled();
    const take = Math.min(100, Math.max(1, input?.limit ?? 50));
    const rows = await this.prisma.prospectAiResearchJob.findMany({
      where: {
        status: ProspectAiResearchJobStatus.REVIEW_REQUIRED,
        ...(input?.prospectId ? { prospectId: input.prospectId } : {}),
      },
      orderBy: [{ finishedAt: 'desc' }, { id: 'desc' }],
      take,
    });
    return rows.map((row) => this.toSummary(row));
  }

  async getJob(jobId: string): Promise<ProspectAiResearchJobDetailDto> {
    this.assertApplySurfaceEnabled();
    const row = await this.prisma.prospectAiResearchJob.findUnique({ where: { id: jobId } });
    if (!row) {
      throw new NotFoundException({ code: 'AI_RESEARCH_JOB_NOT_FOUND', message: 'Job not found' });
    }
    const proposal =
      row.status === ProspectAiResearchJobStatus.REVIEW_REQUIRED
        ? parseProspectAiResearchProposalV1(row.failureDetail)
        : null;
    return {
      ...this.toSummary(row),
      proposal,
    };
  }

  async rejectJob(jobId: string, actorUserId?: string): Promise<ProspectAiResearchRejectResponse> {
    this.assertApplySurfaceEnabled();
    const row = await this.prisma.prospectAiResearchJob.findUnique({ where: { id: jobId } });
    if (!row) {
      throw new NotFoundException({ code: 'AI_RESEARCH_JOB_NOT_FOUND', message: 'Job not found' });
    }
    if (row.status !== ProspectAiResearchJobStatus.REVIEW_REQUIRED) {
      throw new NotFoundException({
        code: 'AI_RESEARCH_JOB_NOT_REVIEWABLE',
        message: 'Job is not awaiting human review',
      });
    }

    await this.prisma.prospectAiResearchJob.update({
      where: { id: jobId },
      data: {
        status: ProspectAiResearchJobStatus.CANCELLED,
        failureCode: PRS_AI_RESEARCH_FAILURE_CODES.PROPOSAL_DISMISSED,
        failureDetail: JSON.stringify({
          dismissedAt: new Date().toISOString(),
          dismissedByUserId: actorUserId ?? null,
        }),
        finishedAt: row.finishedAt ?? new Date(),
      },
    });

    return { jobId, prospectId: row.prospectId, status: 'CANCELLED' };
  }

  private toSummary(row: {
    id: string;
    prospectId: string;
    flow: string;
    inputRevision: string;
    status: ProspectAiResearchJobStatus;
    failureDetail: string | null;
    queuedAt: Date;
    finishedAt: Date | null;
  }): ProspectAiResearchJobSummaryDto {
    let summary: string | null = null;
    if (row.status === ProspectAiResearchJobStatus.REVIEW_REQUIRED) {
      const proposal = parseProspectAiResearchProposalV1(row.failureDetail);
      summary = proposal?.summary ?? null;
    }
    return {
      id: row.id,
      prospectId: row.prospectId,
      flow: row.flow as ProspectAiResearchJobSummaryDto['flow'],
      inputRevision: row.inputRevision,
      status: row.status,
      summary,
      queuedAt: row.queuedAt.toISOString(),
      finishedAt: row.finishedAt?.toISOString() ?? null,
    };
  }
}