import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { LlmGatewayService } from '@modules/ai/llm/llm-gateway.service';
import prsAiResearchConfig from '@config/prs-ai-research.config';
import { PrismaService } from '@shared/database/prisma.service';
import {
  PRS_AI_OUTREACH_CHANNELS,
  PRS_AI_OUTREACH_TEMPLATE_KEYS,
  type PrsAiResearchFlow,
} from './prospect-ai-research.constants';
import {
  buildProspectAiResearchExecutionPrompt,
  buildProspectAiResearchProposalJsonSchema,
} from './prospect-ai-research-execution.schema.util';
import type {
  ProspectAiResearchExecutionInput,
  ProspectAiResearchExecutionOutcome,
  ProspectAiResearchOutreachDraftV1,
  ProspectAiResearchProposalV1,
} from './prospect-ai-research-execution.types';

const MAX_SUMMARY_CHARS = 1200;
const MAX_FIELD_PROPOSALS = 12;

@Injectable()
export class ProspectAiResearchExecutionService {
  private readonly logger = new Logger(ProspectAiResearchExecutionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly llm: LlmGatewayService,
    @Inject(prsAiResearchConfig.KEY)
    private readonly config: ConfigType<typeof prsAiResearchConfig>,
  ) {}

  isExecutionEnabled(): boolean {
    return this.config.executionEnabled;
  }

  async execute(
    input: ProspectAiResearchExecutionInput,
  ): Promise<ProspectAiResearchExecutionOutcome> {
    if (!this.isExecutionEnabled()) {
      return { kind: 'execution_disabled' };
    }

    if (!this.llm.isConfigured()) {
      return { kind: 'provider_not_configured' };
    }

    const prospect = await this.prisma.prospect.findUnique({
      where: { id: input.prospectId },
      select: {
        id: true,
        companyName: true,
        businessType: true,
        website: true,
        phone: true,
        email: true,
        contactName: true,
        city: true,
        country: true,
        fleetSizeEstimate: true,
        notes: true,
        archivedAt: true,
      },
    });

    if (!prospect || prospect.archivedAt) {
      return {
        kind: 'prospect_context_unavailable',
        detail: `prospectId=${input.prospectId}`,
      };
    }

    const { system, user } = buildProspectAiResearchExecutionPrompt({
      flow: input.flow,
      inputRevision: input.inputRevision,
      prospect: {
        id: prospect.id,
        companyName: prospect.companyName,
        businessType: prospect.businessType,
        website: prospect.website,
        phone: prospect.phone,
        email: prospect.email,
        contactName: prospect.contactName,
        city: prospect.city,
        country: prospect.country,
        fleetSizeEstimate: prospect.fleetSizeEstimate,
        notes: prospect.notes,
      },
    });

    try {
      const result = await this.llm.completeJson<Record<string, unknown>>({
        purpose: 'json',
        temperature: 0,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        schema: buildProspectAiResearchProposalJsonSchema(input.flow),
        schemaName: 'synqdrive_prs_ai_research_proposal_v1',
      });

      const proposal = this.parseProposal(result.data, input);
      if (!proposal) {
        return { kind: 'invalid_model_output', detail: 'schema_parse_failed' };
      }

      return {
        kind: 'proposal_ready',
        proposal,
        reconcileEurMicros: this.config.executionReconcileEurMicros,
      };
    } catch (err: unknown) {
      const detail = err instanceof Error ? err.message : String(err);
      this.logger.warn(
        `PRS AI research LLM call failed prospectId=${input.prospectId} flow=${input.flow}: ${detail}`,
      );
      return { kind: 'llm_failure', detail };
    }
  }

  private parseProposal(
    parsed: Record<string, unknown> | null | undefined,
    input: ProspectAiResearchExecutionInput,
  ): ProspectAiResearchProposalV1 | null {
    if (!parsed || typeof parsed !== 'object') return null;

    const summary =
      typeof parsed.summary === 'string'
        ? parsed.summary.trim().slice(0, MAX_SUMMARY_CHARS)
        : '';
    if (!summary) return null;

    if (input.flow === 'G') {
      const outreachDraft = this.parseOutreachDraft(parsed.outreachDraft);
      if (!outreachDraft) return null;
      const unresolvedFlags = Array.isArray(parsed.unresolvedFlags)
        ? parsed.unresolvedFlags
            .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
            .map((v) => v.trim().slice(0, 200))
            .slice(0, 8)
        : [];
      return {
        schemaVersion: 1,
        prospectId: input.prospectId,
        flow: input.flow,
        inputRevision: input.inputRevision,
        summary,
        fieldProposals: [],
        unresolvedFlags,
        outreachDraft,
      };
    }

    const rawFields = Array.isArray(parsed.fieldProposals) ? parsed.fieldProposals : [];
    const fieldProposals: ProspectAiResearchProposalV1['fieldProposals'] = [];

    for (const item of rawFields.slice(0, MAX_FIELD_PROPOSALS)) {
      if (!item || typeof item !== 'object') continue;
      const row = item as Record<string, unknown>;
      const fieldKey = typeof row.fieldKey === 'string' ? row.fieldKey.trim() : '';
      const proposedValue =
        typeof row.proposedValue === 'string' ? row.proposedValue.trim() : '';
      const confidence = row.confidence;
      const rationale = typeof row.rationale === 'string' ? row.rationale.trim() : '';
      if (!fieldKey || !proposedValue || !rationale) continue;
      if (confidence !== 'low' && confidence !== 'medium' && confidence !== 'high') continue;
      fieldProposals.push({
        fieldKey: fieldKey.slice(0, 120),
        proposedValue: proposedValue.slice(0, 2000),
        confidence,
        rationale: rationale.slice(0, 800),
      });
    }

    const unresolvedFlags = Array.isArray(parsed.unresolvedFlags)
      ? parsed.unresolvedFlags
          .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
          .map((v) => v.trim().slice(0, 200))
          .slice(0, 8)
      : [];

    return {
      schemaVersion: 1,
      prospectId: input.prospectId,
      flow: input.flow,
      inputRevision: input.inputRevision,
      summary,
      fieldProposals,
      unresolvedFlags,
    };
  }

  private parseOutreachDraft(raw: unknown): ProspectAiResearchOutreachDraftV1 | null {
    if (!raw || typeof raw !== 'object') return null;
    const row = raw as Record<string, unknown>;
    const channel = row.channel;
    const templateKey = row.templateKey;
    const body = typeof row.body === 'string' ? row.body.trim() : '';
    if (
      typeof channel !== 'string' ||
      !PRS_AI_OUTREACH_CHANNELS.includes(channel as (typeof PRS_AI_OUTREACH_CHANNELS)[number])
    ) {
      return null;
    }
    if (
      typeof templateKey !== 'string' ||
      !PRS_AI_OUTREACH_TEMPLATE_KEYS.includes(
        templateKey as (typeof PRS_AI_OUTREACH_TEMPLATE_KEYS)[number],
      )
    ) {
      return null;
    }
    if (!body) return null;
    const subject =
      row.subject === null || row.subject === undefined
        ? null
        : typeof row.subject === 'string'
          ? row.subject.trim().slice(0, 240) || null
          : null;
    const disclaimer =
      row.disclaimer === null || row.disclaimer === undefined
        ? null
        : typeof row.disclaimer === 'string'
          ? row.disclaimer.trim().slice(0, 600) || null
          : null;
    return {
      channel: channel as ProspectAiResearchOutreachDraftV1['channel'],
      templateKey: templateKey as ProspectAiResearchOutreachDraftV1['templateKey'],
      subject,
      body: body.slice(0, 8000),
      disclaimer,
    };
  }
}