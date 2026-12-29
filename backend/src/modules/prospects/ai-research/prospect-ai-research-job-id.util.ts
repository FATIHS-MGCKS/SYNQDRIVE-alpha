import { createHash } from 'node:crypto';

/** INFRASTRUCTURE_CONTRACT — `jobId = hash(prospectId, flow, inputRevision)`. */
export function buildProspectAiResearchBullJobId(
  prospectId: string,
  flow: string,
  inputRevision: string,
): string {
  const digest = createHash('sha256')
    .update(`${prospectId}:${flow}:${inputRevision}`)
    .digest('hex')
    .slice(0, 40);
  return `prs-ai-research-${digest}`;
}