export const PROSPECT_AI_RESEARCH_JOB_NAME = 'prospect.ai.research' as const;

export type ProspectAiResearchJobData = {
  durableJobId: string;
  prospectId: string;
  flow: string;
  inputRevision: string;
  requestedByUserId?: string;
};