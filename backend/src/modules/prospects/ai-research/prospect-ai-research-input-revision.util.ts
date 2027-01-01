/** Stable dedupe revision for flow H batch rows (per prospect lockVersion + batch id). */
export function buildProspectAiResearchBatchInputRevision(
  batchId: string,
  lockVersion: number,
): string {
  return `H-batch:${batchId}:lv${lockVersion}`;
}