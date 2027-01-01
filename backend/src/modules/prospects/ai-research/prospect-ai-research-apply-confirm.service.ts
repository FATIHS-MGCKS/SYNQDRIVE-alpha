import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  BusinessType,
  ProspectActivityType,
  ProspectAiResearchJobStatus,
  type Prisma,
} from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import type { ConfirmProspectAiResearchApplyDto } from '../dto/confirm-prospect-ai-research-apply.dto';
import { ProspectAiResearchApplyPreviewService } from './prospect-ai-research-apply-preview.service';
import type { ProspectAiResearchApplyConfirmResponse } from './prospect-ai-research-apply.types';
import { ProspectAiResearchReviewService } from './prospect-ai-research-review.service';
import { classifyAiResearchApplyFieldKey } from './prospect-ai-research-apply-field-policy';

const ACTIVE_PROSPECT_WHERE = { archivedAt: null } satisfies Prisma.ProspectWhereInput;

function parseBusinessTypeValue(raw: string): BusinessType | null {
  const trimmed = raw.trim();
  if (Object.values(BusinessType).includes(trimmed as BusinessType)) {
    return trimmed as BusinessType;
  }
  const upper = trimmed.toUpperCase().replace(/\s+/g, '_');
  if (Object.values(BusinessType).includes(upper as BusinessType)) {
    return upper as BusinessType;
  }
  return null;
}

function parseFleetSize(raw: string): number | null {
  const n = Number.parseInt(raw.trim(), 10);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

@Injectable()
export class ProspectAiResearchApplyConfirmService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly previewService: ProspectAiResearchApplyPreviewService,
    private readonly review: ProspectAiResearchReviewService,
  ) {}

  async confirm(
    body: ConfirmProspectAiResearchApplyDto,
    idempotencyKey: string,
    actorUserId?: string,
  ): Promise<ProspectAiResearchApplyConfirmResponse> {
    this.review.assertApplySurfaceEnabled();

    const trimmedKey = idempotencyKey?.trim();
    if (!trimmedKey) {
      throw new BadRequestException({
        code: 'IDEMPOTENCY_KEY_REQUIRED',
        message: 'Idempotency-Key header is required for AI research apply confirm',
      });
    }

    const replay = await this.loadDurableReplay(trimmedKey);
    if (replay) return replay;

    const stored = this.previewService.getStoredPreview(body.previewId);
    if (!stored) {
      throw new ConflictException({
        code: 'IMPORT_STALE_PREVIEW',
        message: 'Apply preview expired or unknown; preview again',
      });
    }
    if (stored.revisionToken !== body.revisionToken) {
      throw new ConflictException({
        code: 'IMPORT_STALE_PREVIEW',
        message: 'Apply preview revision does not match; preview changed since confirmation',
      });
    }
    if (stored.response.jobId !== body.jobId) {
      throw new ConflictException({
        code: 'IMPORT_STALE_PREVIEW',
        message: 'Apply preview job does not match confirm body',
      });
    }
    if (body.lockVersion !== stored.response.lockVersion) {
      throw new ConflictException({
        code: 'LOCK_VERSION_CONFLICT',
        message: 'Prospect lockVersion does not match preview; preview again',
      });
    }

    if (stored.response.applyKind === 'outreach_activity_log') {
      return this.confirmOutreachDraftActivityLog({
        body,
        stored,
        idempotencyKey: trimmedKey,
        actorUserId,
      });
    }

    const readyFields = stored.response.fields.filter((f) => f.status === 'ready');
    if (readyFields.length === 0) {
      throw new BadRequestException({
        code: 'AI_RESEARCH_APPLY_NOTHING_READY',
        message: 'No applyable field changes are ready in this preview',
      });
    }

    const patch: Prisma.ProspectUpdateManyMutationInput = {};
    const appliedFieldKeys: string[] = [];
    const skippedFieldKeys = stored.response.fields
      .filter((f) => f.status === 'skipped' || f.status === 'unchanged')
      .map((f) => f.fieldKey);
    const blockedFieldKeys = stored.response.fields
      .filter((f) => f.status === 'blocked')
      .map((f) => f.fieldKey);

    for (const field of readyFields) {
      const issue = classifyAiResearchApplyFieldKey(field.fieldKey);
      if (issue) continue;
      switch (field.fieldKey) {
        case 'companyName':
          patch.companyName = field.proposedValue.trim();
          appliedFieldKeys.push(field.fieldKey);
          break;
        case 'businessType': {
          const bt = parseBusinessTypeValue(field.proposedValue);
          if (bt) {
            patch.businessType = bt;
            appliedFieldKeys.push(field.fieldKey);
          }
          break;
        }
        case 'website':
          patch.website = field.proposedValue.trim();
          appliedFieldKeys.push(field.fieldKey);
          break;
        case 'phone':
          patch.phone = field.proposedValue.trim();
          appliedFieldKeys.push(field.fieldKey);
          break;
        case 'email':
          patch.email = field.proposedValue.trim();
          appliedFieldKeys.push(field.fieldKey);
          break;
        case 'contactName':
          patch.contactName = field.proposedValue.trim();
          appliedFieldKeys.push(field.fieldKey);
          break;
        case 'city':
          patch.city = field.proposedValue.trim();
          appliedFieldKeys.push(field.fieldKey);
          break;
        case 'country':
          patch.country = field.proposedValue.trim();
          appliedFieldKeys.push(field.fieldKey);
          break;
        case 'fleetSizeEstimate': {
          const fleet = parseFleetSize(field.proposedValue);
          if (fleet != null) {
            patch.fleetSizeEstimate = fleet;
            appliedFieldKeys.push(field.fieldKey);
          }
          break;
        }
        case 'notes':
          patch.notes = field.proposedValue;
          appliedFieldKeys.push(field.fieldKey);
          break;
        default:
          break;
      }
    }

    if (appliedFieldKeys.length === 0) {
      throw new BadRequestException({
        code: 'AI_RESEARCH_APPLY_NOTHING_READY',
        message: 'No valid field values could be applied from preview',
      });
    }

    const response = await this.prisma.$transaction(async (tx) => {
      const prospectUpdate = await tx.prospect.updateMany({
        where: {
          id: stored.response.prospectId,
          lockVersion: body.lockVersion,
          ...ACTIVE_PROSPECT_WHERE,
        },
        data: {
          ...patch,
          lockVersion: { increment: 1 },
          ...(actorUserId ? { updatedByUserId: actorUserId } : {}),
        },
      });
      if (prospectUpdate.count === 0) {
        const exists = await tx.prospect.findFirst({
          where: { id: stored.response.prospectId, ...ACTIVE_PROSPECT_WHERE },
        });
        if (!exists) {
          throw new NotFoundException({ code: 'PROSPECT_NOT_FOUND', message: 'Prospect not found' });
        }
        throw new ConflictException({
          code: 'LOCK_VERSION_CONFLICT',
          message: 'Prospect lockVersion does not match',
        });
      }

      const jobUpdate = await tx.prospectAiResearchJob.updateMany({
        where: {
          id: body.jobId,
          status: ProspectAiResearchJobStatus.REVIEW_REQUIRED,
        },
        data: {
          status: ProspectAiResearchJobStatus.COMPLETED,
          failureCode: null,
          failureDetail: JSON.stringify({
            kind: 'admitted',
            applyKind: 'prospect_fields',
            idempotencyKey: trimmedKey,
            appliedFieldKeys,
            skippedFieldKeys,
            blockedFieldKeys,
            loggedActivityId: null,
            admittedAt: new Date().toISOString(),
            admittedByUserId: actorUserId ?? null,
          }),
          applyConfirmIdempotencyKey: trimmedKey,
          finishedAt: new Date(),
        },
      });
      if (jobUpdate.count === 0) {
        const job = await tx.prospectAiResearchJob.findUnique({ where: { id: body.jobId } });
        if (
          job?.status === ProspectAiResearchJobStatus.COMPLETED &&
          job.applyConfirmIdempotencyKey === trimmedKey
        ) {
          return this.admissionResponseFromJob(job, trimmedKey);
        }
        throw new ConflictException({
          code: 'AI_RESEARCH_JOB_NOT_REVIEWABLE',
          message: 'Job is no longer awaiting review',
        });
      }

      const job = await tx.prospectAiResearchJob.findUniqueOrThrow({ where: { id: body.jobId } });
      return this.admissionResponseFromJob(job, trimmedKey);
    });

    return response;
  }

  private async confirmOutreachDraftActivityLog(input: {
    body: ConfirmProspectAiResearchApplyDto;
    stored: {
      response: {
        prospectId: string;
        outreachDraft: { body: string; subject: string | null; disclaimer: string | null } | null;
        proposalSummary: string;
      };
    };
    idempotencyKey: string;
    actorUserId?: string;
  }): Promise<ProspectAiResearchApplyConfirmResponse> {
    const draft = input.stored.response.outreachDraft;
    if (!draft?.body?.trim()) {
      throw new BadRequestException({
        code: 'AI_RESEARCH_OUTREACH_DRAFT_INVALID',
        message: 'Outreach draft text is not ready for activity logging',
      });
    }

    const bodyText = [
      draft.body.trim(),
      draft.disclaimer?.trim() ? `\n\n---\n${draft.disclaimer.trim()}` : '',
    ]
      .join('')
      .slice(0, 12_000);

    const response = await this.prisma.$transaction(async (tx) => {
      const activity = await tx.prospectActivity.create({
        data: {
          prospectId: input.stored.response.prospectId,
          activityType: ProspectActivityType.AI_REVIEW,
          summary: (draft.subject?.trim() || input.stored.response.proposalSummary).slice(0, 500),
          body: bodyText,
          occurredAt: new Date(),
          createdByUserId: input.actorUserId ?? null,
        },
      });

      const jobUpdate = await tx.prospectAiResearchJob.updateMany({
        where: {
          id: input.body.jobId,
          status: ProspectAiResearchJobStatus.REVIEW_REQUIRED,
        },
        data: {
          status: ProspectAiResearchJobStatus.COMPLETED,
          failureCode: null,
          failureDetail: JSON.stringify({
            kind: 'outreach_draft_logged',
            idempotencyKey: input.idempotencyKey,
            applyKind: 'outreach_activity_log',
            loggedActivityId: activity.id,
            admittedAt: new Date().toISOString(),
            admittedByUserId: input.actorUserId ?? null,
          }),
          applyConfirmIdempotencyKey: input.idempotencyKey,
          finishedAt: new Date(),
        },
      });
      if (jobUpdate.count === 0) {
        const job = await tx.prospectAiResearchJob.findUnique({ where: { id: input.body.jobId } });
        if (
          job?.status === ProspectAiResearchJobStatus.COMPLETED &&
          job.applyConfirmIdempotencyKey === input.idempotencyKey
        ) {
          return this.admissionResponseFromJob(job, input.idempotencyKey);
        }
        throw new ConflictException({
          code: 'AI_RESEARCH_JOB_NOT_REVIEWABLE',
          message: 'Job is no longer awaiting review',
        });
      }

      const job = await tx.prospectAiResearchJob.findUniqueOrThrow({ where: { id: input.body.jobId } });
      return this.admissionResponseFromJob(job, input.idempotencyKey);
    });

    return response;
  }

  private admissionResponseFromJob(
    job: { id: string; prospectId: string; failureDetail: string | null },
    idempotencyKey: string,
  ): ProspectAiResearchApplyConfirmResponse {
    let appliedFieldKeys: string[] = [];
    let skippedFieldKeys: string[] = [];
    let blockedFieldKeys: string[] = [];
    let applyKind: ProspectAiResearchApplyConfirmResponse['applyKind'] = 'prospect_fields';
    let loggedActivityId: string | null = null;
    try {
      const parsed = JSON.parse(job.failureDetail ?? '{}') as Record<string, unknown>;
      if (parsed.applyKind === 'outreach_activity_log') {
        applyKind = 'outreach_activity_log';
      }
      if (typeof parsed.loggedActivityId === 'string') {
        loggedActivityId = parsed.loggedActivityId;
      }
      appliedFieldKeys = Array.isArray(parsed.appliedFieldKeys)
        ? parsed.appliedFieldKeys.filter((k): k is string => typeof k === 'string')
        : [];
      skippedFieldKeys = Array.isArray(parsed.skippedFieldKeys)
        ? parsed.skippedFieldKeys.filter((k): k is string => typeof k === 'string')
        : [];
      blockedFieldKeys = Array.isArray(parsed.blockedFieldKeys)
        ? parsed.blockedFieldKeys.filter((k): k is string => typeof k === 'string')
        : [];
    } catch {
      /* use empty arrays */
    }
    return {
      jobId: job.id,
      prospectId: job.prospectId,
      status: 'COMPLETED',
      idempotencyKey,
      applyKind,
      appliedFieldKeys,
      skippedFieldKeys,
      blockedFieldKeys,
      loggedActivityId,
    };
  }

  private async loadDurableReplay(
    idempotencyKey: string,
  ): Promise<ProspectAiResearchApplyConfirmResponse | null> {
    const job = await this.prisma.prospectAiResearchJob.findFirst({
      where: {
        applyConfirmIdempotencyKey: idempotencyKey,
        status: ProspectAiResearchJobStatus.COMPLETED,
      },
    });
    if (!job) return null;
    return this.admissionResponseFromJob(job, idempotencyKey);
  }
}