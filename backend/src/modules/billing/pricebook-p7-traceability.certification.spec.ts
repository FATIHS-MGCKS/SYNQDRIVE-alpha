import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  RELEASE_CHECKLIST_ARTIFACT,
  TRACEABILITY_CONTRACT,
  buildTraceabilityRowSpecs,
} from './pricebook-p7-traceability-registry';

const repoRoot = join(__dirname, '../../../..');

type TraceResult = 'PASS' | 'CHECKLIST_PENDING' | 'P7_PR2_PENDING' | 'P2_BASELINE';

function repoPath(relative: string): string {
  return join(repoRoot, relative);
}

describe('P7-PR1 certification traceability (F10 / G06 / TRACEABILITY)', () => {
  it('covers every in-scope and P2-baseline matrix row with gate-appropriate evidence', () => {
    const specs = buildTraceabilityRowSpecs();
    expect(specs.length).toBeGreaterThanOrEqual(104);

    const records: Array<{
      caseId: string;
      authorityClause: string;
      phase: string;
      gate: string;
      result: TraceResult;
      artifactUri: string;
      testedCommitSha: string;
    }> = [];

    const testedCommitSha = process.env.GITHUB_SHA ?? process.env.CI_COMMIT_SHA ?? 'LOCAL_DEV';

    for (const row of specs) {
      for (const binding of row.artifactBindings) {
        expect(existsSync(repoPath(binding))).toBe(true);
      }

      let result: TraceResult;
      if (row.gateClass === 'release-checklist') {
        result = 'CHECKLIST_PENDING';
        expect(existsSync(repoPath(RELEASE_CHECKLIST_ARTIFACT))).toBe(true);
      } else if (row.gateClass === 'p7-pr2-pending') {
        result = 'P7_PR2_PENDING';
      } else if (row.gateClass === 'p2-baseline') {
        result = 'P2_BASELINE';
      } else {
        result = 'PASS';
      }

      records.push({
        caseId: row.caseId,
        authorityClause: row.caseId,
        phase: 'P7-PR1',
        gate: row.gateClass,
        result,
        artifactUri: row.artifactBindings[0] ?? RELEASE_CHECKLIST_ARTIFACT,
        testedCommitSha,
      });
    }

    expect(records.some((r) => r.caseId === 'TRACEABILITY' && r.result === 'PASS')).toBe(true);
    expect(records.some((r) => r.caseId === 'EXACT-SHA' && r.result === 'CHECKLIST_PENDING')).toBe(
      true,
    );
    expect(records.some((r) => r.caseId === 'IAM-MFA' && r.result === 'P7_PR2_PENDING')).toBe(true);
    expect(readFileSync(repoPath(TRACEABILITY_CONTRACT), 'utf8')).toContain('"schemaVersion"');
  });

  it('documents certification gate manifest bindings', () => {
    const manifest = JSON.parse(
      readFileSync(
        repoPath('backend/scripts/test/billing-p7-certification-gate-suite-manifest.json'),
        'utf8',
      ),
    ) as { mandatoryGates: Array<{ id: string; npmScript?: string }> };
    expect(manifest.mandatoryGates.some((g) => g.id === 'GATE_P7_TRACEABILITY')).toBe(true);
    expect(manifest.mandatoryGates.some((g) => g.id === 'GATE_P7_LEGACY_REMOVED')).toBe(true);
  });
});