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

const OUTREACH_DRAFT_OBJECT = {
  type: 'object',
  additionalProperties: false,
  properties: {
    channel: { type: 'string', enum: ['email', 'phone_script', 'linkedin'] },
    templateKey: {
      type: 'string',
      enum: ['intro', 'follow_up', 'meeting_request', 'value_proposition'],
    },
    subject: { type: ['string', 'null'], maxLength: 240 },
    body: { type: 'string', maxLength: 8000 },
    disclaimer: { type: ['string', 'null'], maxLength: 600 },
  },
  required: ['channel', 'templateKey', 'body'],
} as const;

/** Mistral `completeJson` schema — enrichment (B–F,H) or outreach draft (G). */
export function buildProspectAiResearchProposalJsonSchema(flow: PrsAiResearchFlow): Record<string, unknown> {
  if (flow === 'G') {
    return {
      type: 'object',
      additionalProperties: false,
      properties: {
        summary: { type: 'string', maxLength: 1200 },
        outreachDraft: OUTREACH_DRAFT_OBJECT,
        unresolvedFlags: {
          type: 'array',
          maxItems: 8,
          items: { type: 'string', maxLength: 200 },
        },
        flowHint: { type: 'string', enum: ['G'] },
      },
      required: ['summary', 'outreachDraft', 'unresolvedFlags'],
    };
  }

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
  const systemParts = [
    'You are SynqDrive acquisition research assistant.',
    'Analyze only the supplied existing prospect record.',
    'Do not invent prospect identities or create new customer records.',
    'Flag unverifiable claims in unresolvedFlags.',
  ];
  if (input.flow === 'G') {
    systemParts.push(
      'Produce assisted outreach draft text only — never schedule sends or claim legal contact approval.',
      'Return JSON with outreachDraft (subject optional, body required, disclaimer when eligibility is unclear).',
    );
  } else {
    systemParts.push(
      'Return JSON matching the schema: field-level proposals with confidence and rationale.',
    );
  }
  const system = systemParts.join(' ');

  const user = [
    `Flow: ${input.flow}`,
    `Input revision: ${input.inputRevision}`,
    'Prospect context (authorized canonical record only):',
    JSON.stringify(input.prospect, null, 0),
  ].join('\n');

  return { system, user };
}