import { buildProspectAiResearchBullJobId } from './prospect-ai-research-job-id.util';

describe('buildProspectAiResearchBullJobId', () => {
  it('is stable and prefixed for dedupe policy', () => {
    const a = buildProspectAiResearchBullJobId('p1', 'B', 'rev-1');
    const b = buildProspectAiResearchBullJobId('p1', 'B', 'rev-1');
    const c = buildProspectAiResearchBullJobId('p1', 'B', 'rev-2');
    expect(a).toBe(b);
    expect(a).toMatch(/^prs-ai-research-[a-f0-9]{40}$/);
    expect(a).not.toBe(c);
  });
});