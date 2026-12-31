import { buildProspectAiResearchBatchInputRevision } from './prospect-ai-research-input-revision.util';

describe('buildProspectAiResearchBatchInputRevision', () => {
  it('includes batch id and lockVersion', () => {
    expect(buildProspectAiResearchBatchInputRevision('batch-uuid', 7)).toBe(
      'H-batch:batch-uuid:lv7',
    );
  });
});