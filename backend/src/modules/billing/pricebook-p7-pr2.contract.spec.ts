import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const repoRoot = join(__dirname, '../../../..');

function read(relativePath: string): string {
  return readFileSync(join(repoRoot, relativePath), 'utf8');
}

describe('P7-PR2 integrated certification contract', () => {
  it('wires P7-PR2 gates into npm scripts and postgres CI', () => {
    const pkg = read('backend/package.json');
    const ci = read('backend/scripts/test/pricebook-publish-postgres-ci.sh');
    for (const script of [
      'test:billing:pricebook:p7:certification:iam-mfa',
      'test:billing:pricebook:p7:certification:p1r',
      'test:billing:pricebook:p7:certification:release-ready',
    ]) {
      expect(pkg).toContain(script);
    }
    expect(ci).toContain('test:billing:pricebook:p7:certification');
  });

  it('declares RELEASE_READY without claiming deploy authorization', () => {
    const attestation = read(
      'architecture/billing-saas/evidence/BILLING_P7_RELEASE_READY_ATTESTATION_2026-12-11.md',
    );
    expect(attestation).toContain('RELEASE_READY_AWAITING_OWNER_AUTHORIZATION');
    expect(attestation).toContain('NOT AUTHORIZED');
    expect(attestation).not.toMatch(/PRODUCTION_VERIFIED/);
  });
});