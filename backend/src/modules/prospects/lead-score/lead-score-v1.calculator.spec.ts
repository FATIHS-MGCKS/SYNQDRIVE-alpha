import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { calculateLeadScoreV1 } from './lead-score-v1.calculator';
import { LEAD_SCORE_V1_COMPONENT_MAX, LEAD_SCORE_V1_TOTAL_MAX } from './lead-score-v1.constants';
import type { LeadScoreV1Input } from './lead-score-v1.types';

const FIXTURES_DIR = join(
  __dirname,
  '../../../../../architecture/prospects/fixtures',
);

type FixtureExample = {
  label: string;
  economic: number;
  digital: number;
  completeness: number;
  market_plausibility: number;
  engagement: number;
  lead_score: number;
  research_confidence_score: number;
};

type FixtureInputExample = {
  label: string;
  input: Omit<LeadScoreV1Input, 'engagement'> & {
    engagement: {
      activityCountLast90Days: number;
      lastActivityAt?: string | null;
      lastContactedAt?: string | null;
    };
  };
};

function loadJson<T>(name: string): T {
  return JSON.parse(readFileSync(join(FIXTURES_DIR, name), 'utf8')) as T;
}

function parseInput(raw: FixtureInputExample['input']): LeadScoreV1Input {
  return {
    ...raw,
    engagement: {
      activityCountLast90Days: raw.engagement.activityCountLast90Days,
      lastActivityAt: raw.engagement.lastActivityAt
        ? new Date(raw.engagement.lastActivityAt)
        : null,
      lastContactedAt: raw.engagement.lastContactedAt
        ? new Date(raw.engagement.lastContactedAt)
        : null,
    },
  };
}

describe('lead score v1.1 calculator', () => {
  const fixedNow = new Date('2026-12-30T12:00:00.000Z');

  const outputs = loadJson<{ examples: FixtureExample[] }>('lead-score-v1-examples.json');
  const inputs = loadJson<{ examples: FixtureInputExample[] }>(
    'lead-score-v1-example-inputs.json',
  );

  it('fixture rows are internally consistent (components sum to lead_score)', () => {
    for (const ex of outputs.examples) {
      const sum =
        ex.economic +
        ex.digital +
        ex.completeness +
        ex.market_plausibility +
        ex.engagement;
      expect(sum).toBe(ex.lead_score);
      expect(ex.lead_score).toBeLessThanOrEqual(LEAD_SCORE_V1_TOTAL_MAX);
    }
  });

  it.each(outputs.examples.map((ex) => [ex.label, ex] as const))(
    'matches architecture fixture %s',
    (label, expected) => {
      const inputRow = inputs.examples.find((r) => r.label === label);
      expect(inputRow).toBeDefined();
      const result = calculateLeadScoreV1(parseInput(inputRow!.input), { now: fixedNow });
      expect(result.economic).toBe(expected.economic);
      expect(result.digital).toBe(expected.digital);
      expect(result.completeness).toBe(expected.completeness);
      expect(result.marketPlausibility).toBe(expected.market_plausibility);
      expect(result.engagement).toBe(expected.engagement);
      expect(result.leadScore).toBe(expected.lead_score);
      expect(result.researchConfidenceScore).toBe(expected.research_confidence_score);
    },
  );

  it('never exceeds component caps', () => {
    const maxInput = parseInput(inputs.examples.find((e) => e.label === 'boundary_max')!.input);
    const result = calculateLeadScoreV1(maxInput, { now: fixedNow });
    expect(result.economic).toBeLessThanOrEqual(LEAD_SCORE_V1_COMPONENT_MAX.economic);
    expect(result.digital).toBeLessThanOrEqual(LEAD_SCORE_V1_COMPONENT_MAX.digital);
    expect(result.completeness).toBeLessThanOrEqual(LEAD_SCORE_V1_COMPONENT_MAX.completeness);
    expect(result.marketPlausibility).toBeLessThanOrEqual(
      LEAD_SCORE_V1_COMPONENT_MAX.marketPlausibility,
    );
    expect(result.engagement).toBeLessThanOrEqual(LEAD_SCORE_V1_COMPONENT_MAX.engagement);
    expect(result.explainability.version).toBe('lead_score_v1.1.0');
  });

  it('applies legal economic cap without inflating engagement', () => {
    const legal = parseInput(
      inputs.examples.find((e) => e.label === 'legal_qualification_cap')!.input,
    );
    const result = calculateLeadScoreV1(legal, { now: fixedNow });
    expect(result.economic).toBe(10);
    expect(result.explainability.economic.legalCapApplied).toBe(true);
    expect(result.engagement).toBeGreaterThan(0);
  });
});