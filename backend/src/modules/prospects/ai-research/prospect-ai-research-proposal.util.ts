import type {
  ProspectAiResearchOutreachDraftV1,
  ProspectAiResearchProposalV1,
} from './prospect-ai-research-execution.types';
import {
  PRS_AI_OUTREACH_CHANNELS,
  PRS_AI_OUTREACH_TEMPLATE_KEYS,
} from './prospect-ai-research.constants';
import { ProspectAiResearchJobService } from './prospect-ai-research-job.service';

function parseOutreachDraftBlock(raw: unknown): ProspectAiResearchOutreachDraftV1 | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const row = raw as Record<string, unknown>;
  const channel = row.channel;
  const templateKey = row.templateKey;
  const body = typeof row.body === 'string' ? row.body.trim() : '';
  if (
    typeof channel !== 'string' ||
    !PRS_AI_OUTREACH_CHANNELS.includes(channel as (typeof PRS_AI_OUTREACH_CHANNELS)[number]) ||
    typeof templateKey !== 'string' ||
    !PRS_AI_OUTREACH_TEMPLATE_KEYS.includes(
      templateKey as (typeof PRS_AI_OUTREACH_TEMPLATE_KEYS)[number],
    ) ||
    !body
  ) {
    return undefined;
  }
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

export function parseProspectAiResearchProposalV1(
  raw: string | null | undefined,
): ProspectAiResearchProposalV1 | null {
  if (!raw?.trim()) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return null;
    const p = parsed as Record<string, unknown>;
    if (p.schemaVersion !== 1) return null;
    const prospectId = typeof p.prospectId === 'string' ? p.prospectId : '';
    const flow = typeof p.flow === 'string' ? p.flow : '';
    if (!ProspectAiResearchJobService.isAllowedFlow(flow)) return null;
    const inputRevision = typeof p.inputRevision === 'string' ? p.inputRevision : '';
    const summary = typeof p.summary === 'string' ? p.summary : '';
    if (!prospectId || !inputRevision) return null;
    const fieldProposals: ProspectAiResearchProposalV1['fieldProposals'] = [];
    if (Array.isArray(p.fieldProposals)) {
      for (const row of p.fieldProposals) {
        if (!row || typeof row !== 'object') continue;
        const item = row as Record<string, unknown>;
        const fieldKey = typeof item.fieldKey === 'string' ? item.fieldKey.trim() : '';
        const proposedValue = typeof item.proposedValue === 'string' ? item.proposedValue : '';
        const rationale = typeof item.rationale === 'string' ? item.rationale : '';
        const confidence = item.confidence;
        if (
          !fieldKey ||
          !proposedValue ||
          (confidence !== 'low' && confidence !== 'medium' && confidence !== 'high')
        ) {
          continue;
        }
        fieldProposals.push({
          fieldKey,
          proposedValue,
          confidence,
          rationale,
        });
      }
    }
    const unresolvedFlags: string[] = [];
    if (Array.isArray(p.unresolvedFlags)) {
      for (const flag of p.unresolvedFlags) {
        if (typeof flag === 'string' && flag.trim()) unresolvedFlags.push(flag.trim());
      }
    }
    const outreachDraft = parseOutreachDraftBlock(p.outreachDraft);
    if (flow === 'G' && !outreachDraft) return null;

    return {
      schemaVersion: 1,
      prospectId,
      flow,
      inputRevision,
      summary,
      fieldProposals,
      unresolvedFlags,
      ...(outreachDraft ? { outreachDraft } : {}),
    };
  } catch {
    return null;
  }
}