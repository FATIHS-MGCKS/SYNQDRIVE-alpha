import type { PrsAiResearchFlow } from './prospect-ai-research.constants';

const FIELD_PROPOSAL_ITEM = {
  type: 'object',
  additionalProperties: false,
  properties: {
    fieldKey: { type: 'string', maxLength: 120 },
    proposedValue: { type: 'string', maxLength: 2000 },
    confidence: { type: 'string', enum: ['low', 'medium', 'high'] },
    rationale: { type: 'string', maxLength: 800 },
  },
  required: ['fieldKey', 'proposedValue', 'confidence', 'rationale'],
} as const;

/** Mistral `completeJson` schema — CAPABILITY-A enrichment skeleton (flows B–H share shape in U-P6-003). */
export function buildProspectAiResearchProposalJsonSchema(flow: PrsAiResearchFlow): Record<string, unknown> {
  return {
    type: 'object',
    additionalProperties: false,
    properties: {
      summary: { type: 'string', maxLength: 1200 },
      fieldProposals: {
        type: 'array',
        maxItems: 12,
        items: FIELD_PROPOSAL_ITEM,
      },
      unresolvedFlags: {
        type: 'array',
        maxItems: 8,
        items: { type: 'string', maxLength: 200 },
      },
      flowHint: { type: 'string', enum: [flow] },
    },
    required: ['summary', 'fieldProposals', 'unresolvedFlags'],
  };
}

export function buildProspectAiResearchExecutionPrompt(input: {
  flow: PrsAiResearchFlow;
  inputRevision: string;
  prospect: {
    id: string;
    companyName: string;
    businessType: string;
    website: string | null;
    phone: string | null;
    email: string | null;
    contactName: string | null;
    city: string | null;
    country: string | null;
    fleetSizeEstimate: number | null;
    notes: string | null;
  };
}): { system: string; user: string } {
  const system = [
    'You are SynqDrive acquisition research assistant.',
    'Analyze only the supplied existing prospect record.',
    'Do not invent prospect identities or create new customer records.',
    'Return JSON matching the schema: field-level proposals with confidence and rationale.',
    'Flag unverifiable claims in unresolvedFlags.',
  ].join(' ');

  const user = [
    `Flow: ${input.flow}`,
    `Input revision: ${input.inputRevision}`,
    'Prospect context (authorized canonical record only):',
    JSON.stringify(input.prospect, null, 0),
  ].join('\n');

  return { system, user };
}