import type { ProspectAiResearchProposalV1 } from './prospect-ai-research-execution.types';
import type { PrsAiResearchFlow } from './prospect-ai-research.constants';

export type ProspectAiResearchJobSummaryDto = {
  id: string;
  prospectId: string;
  flow: PrsAiResearchFlow;
  inputRevision: string;
  status: string;
  summary: string | null;
  queuedAt: string;
  finishedAt: string | null;
};

export type ProspectAiResearchJobDetailDto = ProspectAiResearchJobSummaryDto & {
  proposal: ProspectAiResearchProposalV1 | null;
};

export type ProspectAiResearchApplyFieldDiff = {
  fieldKey: string;
  currentValue: string | null;
  proposedValue: string;
  confidence: 'low' | 'medium' | 'high';
  rationale: string;
  status: 'ready' | 'blocked' | 'unchanged' | 'skipped';
  issueCode?: string;
  issueMessage?: string;
};

export type ProspectAiResearchApplyPreviewResponse = {
  previewId: string;
  revisionToken: string;
  jobId: string;
  prospectId: string;
  lockVersion: number;
  proposalSummary: string;
  unresolvedFlags: string[];
  fields: ProspectAiResearchApplyFieldDiff[];
  blockedCount: number;
  readyCount: number;
};

export type ProspectAiResearchApplyConfirmResponse = {
  jobId: string;
  prospectId: string;
  status: 'COMPLETED';
  idempotencyKey: string;
  appliedFieldKeys: string[];
  skippedFieldKeys: string[];
  blockedFieldKeys: string[];
};

export type ProspectAiResearchRejectResponse = {
  jobId: string;
  prospectId: string;
  status: 'CANCELLED';
};