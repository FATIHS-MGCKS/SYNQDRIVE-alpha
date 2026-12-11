import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const repoRoot = join(__dirname, '../../../..');

function read(relativePath: string): string {
  return readFileSync(join(repoRoot, relativePath), 'utf8');
}

describe('P7-PR1 legacy removal + certification gates contract', () => {
  it('wires P7 certification npm scripts and postgres CI gate', () => {
    const pkg = read('backend/package.json');
    const ci = read('backend/scripts/test/pricebook-publish-postgres-ci.sh');
    expect(pkg).toContain('test:billing:pricebook:p7:certification');
    expect(pkg).toContain('pricebook-p7-legacy-removed.contract');
    expect(pkg).toContain('pricebook-p7-traceability.certification');
    expect(ci).toContain('test:billing:pricebook:p7:certification');
  });

  it('registers certification gate manifest and release checklist artifacts', () => {
    const manifest = read('backend/scripts/test/billing-p7-certification-gate-suite-manifest.json');
    expect(manifest).toContain('GATE_P7_LEGACY_REMOVED');
    expect(manifest).toContain('RELEASE_READY_AWAITING_OWNER_AUTHORIZATION');
    expect(read('architecture/billing-saas/evidence/BILLING_P7_RELEASE_READINESS_CHECKLIST_2026-12-11.md')).toContain(
      'CHECKLIST_PENDING',
    );
  });
});