import { createHash, randomUUID } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ProspectAiResearchJobStatus } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { PRS_AI_RESEARCH_APPLY_PREVIEW_TTL_MS } from './prospect-ai-research.constants';
import { classifyAiResearchApplyFieldKey } from './prospect-ai-research-apply-field-policy';
import type { ProspectAiResearchApplyPreviewResponse } from './prospect-ai-research-apply.types';
import { parseProspectAiResearchProposalV1 } from './prospect-ai-research-proposal.util';
import { prospectScalarFieldAsString } from './prospect-ai-research-prospect-field-values.util';
import { ProspectAiResearchReviewService } from './prospect-ai-research-review.service';

type StoredApplyPreview = {
  revisionToken: string;
  expiresAt: number;
  response: Omit<ProspectAiResearchApplyPreviewResponse, 'previewId' | 'revisionToken'>;
};

function stablePreviewPayload(
  response: Omit<ProspectAiResearchApplyPreviewResponse, 'previewId' | 'revisionToken'>,
): string {
  return JSON.stringify(response);
}

@Injectable()
export class ProspectAiResearchApplyPreviewService {
  private readonly previews = new Map<string, StoredApplyPreview>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly review: ProspectAiResearchReviewService,
  ) {}

  async previewApply(
    jobId: string,
    selectedFieldKeys?: string[],
  ): Promise<ProspectAiResearchApplyPreviewResponse> {
    this.review.assertApplySurfaceEnabled();
    this.evictExpired();

    const job = await this.prisma.prospectAiResearchJob.findUnique({ where: { id: jobId } });
    if (!job || job.status !== ProspectAiResearchJobStatus.REVIEW_REQUIRED) {
      throw new NotFoundException({
        code: 'AI_RESEARCH_JOB_NOT_REVIEWABLE',
        message: 'Job is not awaiting human review',
      });
    }

    const proposal = parseProspectAiResearchProposalV1(job.failureDetail);
    if (!proposal) {
      throw new ConflictException({
        code: 'AI_RESEARCH_PROPOSAL_INVALID',
        message: 'Stored proposal payload is invalid',
      });
    }

    const prospect = await this.prisma.prospect.findFirst({
      where: { id: job.prospectId, archivedAt: null },
    });
    if (!prospect) {
      throw new NotFoundException({ code: 'PROSPECT_NOT_FOUND', message: 'Prospect not found' });
    }

    if (job.flow === 'G') {
      const draft = proposal.outreachDraft;
      if (!draft?.body?.trim()) {
        throw new ConflictException({
          code: 'AI_RESEARCH_OUTREACH_DRAFT_INVALID',
          message: 'Outreach draft proposal is missing body text',
        });
      }
      const body = {
        jobId,
        prospectId: job.prospectId,
        lockVersion: prospect.lockVersion,
        proposalSummary: proposal.summary,
        unresolvedFlags: proposal.unresolvedFlags,
        applyKind: 'outreach_activity_log' as const,
        fields: [] as ProspectAiResearchApplyPreviewResponse['fields'],
        outreachDraft: draft,
        blockedCount: 0,
        readyCount: 1,
      };
      const revisionToken = createHash('sha256').update(stablePreviewPayload(body)).digest('hex');
      const previewId = randomUUID();
      const response: ProspectAiResearchApplyPreviewResponse = {
        previewId,
        revisionToken,
        ...body,
      };
      this.previews.set(previewId, {
        revisionToken,
        expiresAt: Date.now() + PRS_AI_RESEARCH_APPLY_PREVIEW_TTL_MS,
        response: body,
      });
      return response;
    }

    const selected = new Set(
      (selectedFieldKeys?.length ? selectedFieldKeys : proposal.fieldProposals.map((f) => f.fieldKey))
        .map((k) => k.trim())
        .filter(Boolean),
    );

    const fields = proposal.fieldProposals.map((fp) => {
      const issue = classifyAiResearchApplyFieldKey(fp.fieldKey);
      const currentValue = prospectScalarFieldAsString(prospect, fp.fieldKey);
      if (issue) {
        return {
          fieldKey: fp.fieldKey,
          currentValue,
          proposedValue: fp.proposedValue,
          confidence: fp.confidence,
          rationale: fp.rationale,
          status: 'blocked' as const,
          issueCode: issue.code,
          issueMessage: issue.message,
        };
      }
      if (!selected.has(fp.fieldKey)) {
        return {
          fieldKey: fp.fieldKey,
          currentValue,
          proposedValue: fp.proposedValue,
          confidence: fp.confidence,
          rationale: fp.rationale,
          status: 'skipped' as const,
        };
      }
      if (currentValue === fp.proposedValue) {
        return {
          fieldKey: fp.fieldKey,
          currentValue,
          proposedValue: fp.proposedValue,
          confidence: fp.confidence,
          rationale: fp.rationale,
          status: 'unchanged' as const,
        };
      }
      return {
        fieldKey: fp.fieldKey,
        currentValue,
        proposedValue: fp.proposedValue,
        confidence: fp.confidence,
        rationale: fp.rationale,
        status: 'ready' as const,
      };
    });

    let blockedCount = 0;
    let readyCount = 0;
    for (const field of fields) {
      if (field.status === 'blocked') blockedCount += 1;
      if (field.status === 'ready') readyCount += 1;
    }

    const body = {
      jobId,
      prospectId: job.prospectId,
      lockVersion: prospect.lockVersion,
      proposalSummary: proposal.summary,
      unresolvedFlags: proposal.unresolvedFlags,
      applyKind: 'prospect_fields' as const,
      fields,
      outreachDraft: null,
      blockedCount,
      readyCount,
    };

    const revisionToken = createHash('sha256').update(stablePreviewPayload(body)).digest('hex');
    const previewId = randomUUID();
    const response: ProspectAiResearchApplyPreviewResponse = {
      previewId,
      revisionToken,
      ...body,
    };

    this.previews.set(previewId, {
      revisionToken,
      expiresAt: Date.now() + PRS_AI_RESEARCH_APPLY_PREVIEW_TTL_MS,
      response: body,
    });

    return response;
  }

  getStoredPreview(previewId: string): StoredApplyPreview | undefined {
    this.evictExpired();
    return this.previews.get(previewId);
  }

  private evictExpired(): void {
    const now = Date.now();
    for (const [id, stored] of this.previews) {
      if (stored.expiresAt <= now) this.previews.delete(id);
    }
  }
}