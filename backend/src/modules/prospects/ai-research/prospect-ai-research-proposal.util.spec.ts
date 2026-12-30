import { parseProspectAiResearchProposalV1 } from './prospect-ai-research-proposal.util';

describe('parseProspectAiResearchProposalV1', () => {
  it('parses valid v1 proposal JSON', () => {
    const raw = JSON.stringify({
      schemaVersion: 1,
      prospectId: 'p1',
      flow: 'B',
      inputRevision: 'rev-1',
      summary: 'ok',
      fieldProposals: [
        {
          fieldKey: 'website',
          proposedValue: 'https://example.com',
          confidence: 'high',
          rationale: 'found',
        },
      ],
      unresolvedFlags: ['x'],
    });
    const parsed = parseProspectAiResearchProposalV1(raw);
    expect(parsed?.prospectId).toBe('p1');
    expect(parsed?.fieldProposals).toHaveLength(1);
  });

  it('returns null for invalid JSON', () => {
    expect(parseProspectAiResearchProposalV1('not-json')).toBeNull();
  });
});