import type {
  PrsAiOutreachChannel,
  PrsAiOutreachTemplateKey,
  PrsAiResearchFlow,
} from './prospect-ai-research.constants';

export type ProspectAiResearchOutreachDraftV1 = {
  channel: PrsAiOutreachChannel;
  templateKey: PrsAiOutreachTemplateKey;
  subject: string | null;
  body: string;
  disclaimer: string | null;
};

/** Versioned structured proposal skeleton (persisted until U-P6-004 admission UI). */
export type ProspectAiResearchProposalV1 = {
  schemaVersion: 1;
  prospectId: string;
  flow: PrsAiResearchFlow;
  inputRevision: string;
  summary: string;
  fieldProposals: Array<{
    fieldKey: string;
    proposedValue: string;
    confidence: 'low' | 'medium' | 'high';
    rationale: string;
  }>;
  unresolvedFlags: string[];
  outreachDraft?: ProspectAiResearchOutreachDraftV1;
};

export type ProspectAiResearchExecutionInput = {
  prospectId: string;
  flow: PrsAiResearchFlow;
  inputRevision: string;
};

export type ProspectAiResearchExecutionOutcome =
  | { kind: 'execution_disabled' }
  | { kind: 'provider_not_configured' }
  | { kind: 'prospect_context_unavailable'; detail: string }
  | { kind: 'llm_failure'; detail: string }
  | { kind: 'invalid_model_output'; detail: string }
  | { kind: 'proposal_ready'; proposal: ProspectAiResearchProposalV1; reconcileEurMicros: bigint };