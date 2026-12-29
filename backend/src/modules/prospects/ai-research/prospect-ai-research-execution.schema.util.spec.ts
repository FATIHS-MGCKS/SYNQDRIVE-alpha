import {
  buildProspectAiResearchExecutionPrompt,
  buildProspectAiResearchProposalJsonSchema,
} from './prospect-ai-research-execution.schema.util';

describe('prospect-ai-research-execution.schema.util', () => {
  it('builds JSON schema with required proposal fields', () => {
    const schema = buildProspectAiResearchProposalJsonSchema('B');
    expect(schema).toEqual(
      expect.objectContaining({
        type: 'object',
        required: expect.arrayContaining(['summary', 'fieldProposals', 'unresolvedFlags']),
      }),
    );
  });

  it('includes prospect id in user prompt', () => {
    const { user } = buildProspectAiResearchExecutionPrompt({
      flow: 'D',
      inputRevision: 'r1',
      prospect: {
        id: 'uuid-1',
        companyName: 'Co',
        businessType: 'RENTAL_COMPANY',
        website: null,
        phone: null,
        email: null,
        contactName: null,
        city: null,
        country: null,
        fleetSizeEstimate: null,
        notes: null,
      },
    });
    expect(user).toContain('uuid-1');
    expect(user).toContain('Flow: D');
  });
});