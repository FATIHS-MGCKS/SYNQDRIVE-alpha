import type { ProspectAiResearchProposalV1 } from './prospect-ai-research-execution.types';
import { ProspectAiResearchJobService } from './prospect-ai-research-job.service';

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
    return {
      schemaVersion: 1,
      prospectId,
      flow,
      inputRevision,
      summary,
      fieldProposals,
      unresolvedFlags,
    };
  } catch {
    return null;
  }
}