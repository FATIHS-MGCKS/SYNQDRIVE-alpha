/** Stable dedupe revision for flow H batch rows (per prospect lockVersion + batch id). */
export function buildProspectAiResearchBatchInputRevision(
  batchId: string,
  lockVersion: number,
): string {
  return `H-batch:${batchId}:lv${lockVersion}`;
}

/** Stable dedupe revision for flow G outreach drafts (channel + template + lockVersion). */
export function buildProspectAiResearchOutreachInputRevision(
  channel: string,
  templateKey: string,
  lockVersion: number,
): string {
  return `G-outreach:${channel}:${templateKey}:lv${lockVersion}`;
}