import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const repoRoot = join(__dirname, '../../../..');

const P1R_DISPOSABLE_SQL =
  'architecture/billing-saas/evidence/P2_P1R_SCHEMA_VALIDATION_QUERIES_2026-12-08.sql';
const P1R_CLASSIFICATION =
  'architecture/billing-saas/evidence/P7_P1R_DISPOSABLE_CLASSIFICATION_2026-12-11.md';

describe('P7-PR2 P1R disposable PostgreSQL leg (G07 / P1R-SCHEMA)', () => {
  it('runs versioned P1R schema validation on disposable PostgreSQL in the pricebook gate', () => {
    const ci = readFileSync(
      join(repoRoot, 'backend/scripts/test/pricebook-publish-postgres-ci.sh'),
      'utf8',
    );
    expect(ci).toContain(P1R_DISPOSABLE_SQL);
    expect(existsSync(join(repoRoot, P1R_DISPOSABLE_SQL))).toBe(true);
  });

  it('publishes P1R classification artifact with disposable PASS and production leg pending', () => {
    const doc = readFileSync(join(repoRoot, P1R_CLASSIFICATION), 'utf8');
    expect(doc).toContain('P1R-SCHEMA');
    expect(doc).toContain('DISPOSABLE_PG');
    expect(doc).toContain('CHECKLIST_PENDING');
    expect(doc).not.toMatch(/PRODUCTION_VERIFIED/);
  });
});