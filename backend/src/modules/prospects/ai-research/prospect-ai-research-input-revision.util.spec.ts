import {
  buildProspectAiResearchBatchInputRevision,
  buildProspectAiResearchOutreachInputRevision,
} from './prospect-ai-research-input-revision.util';

describe('buildProspectAiResearchBatchInputRevision', () => {
  it('includes batch id and lockVersion', () => {
    expect(buildProspectAiResearchBatchInputRevision('batch-uuid', 7)).toBe(
      'H-batch:batch-uuid:lv7',
    );
  });
});

describe('buildProspectAiResearchOutreachInputRevision', () => {
  it('includes channel, template, and lockVersion', () => {
    expect(buildProspectAiResearchOutreachInputRevision('email', 'intro', 2)).toBe(
      'G-outreach:email:intro:lv2',
    );
  });
});