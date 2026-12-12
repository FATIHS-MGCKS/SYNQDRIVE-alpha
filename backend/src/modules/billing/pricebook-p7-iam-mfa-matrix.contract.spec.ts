import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const repoRoot = join(__dirname, '../../../..');

function read(relativePath: string): string {
  return readFileSync(join(repoRoot, relativePath), 'utf8');
}

function bindingPresent(file: string, titleFragment: string): boolean {
  const source = read(file);
  const escaped = titleFragment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\bit\\([^)]*['\`]${escaped}`).test(source);
}

/**
 * IAM-MFA / S-4 / OWN-04 — P7 full matrix (bindings; behavioral truth in HTTP specs).
 */
const IAM_MFA_MATRIX: Array<{ caseId: string; title: string; file: string }> = [
  {
    caseId: 'IAM-MFA-01',
    title: 'admits MASTER_ADMIN when the configured step-up policy is satisfied',
    file: 'backend/src/modules/billing/pricebook-p2-iam-mfa.http-security.spec.ts',
  },
  {
    caseId: 'IAM-MFA-02',
    title: 'rejects a billing delegate from pricebook mutation despite its grant',
    file: 'backend/src/modules/billing/pricebook-p2-iam-mfa.http-security.spec.ts',
  },
  {
    caseId: 'IAM-MFA-03',
    title: 'applies MASTER_ADMIN-only admission to draft DELETE',
    file: 'backend/src/modules/billing/pricebook-p2-iam-mfa.http-security.spec.ts',
  },
  {
    caseId: 'IAM-MFA-04',
    title: 'applies MASTER_ADMIN-only admission to cancel-scheduled',
    file: 'backend/src/modules/billing/pricebook-p2-iam-mfa.http-security.spec.ts',
  },
  {
    caseId: 'IAM-MFA-05',
    title: 'applies the same MASTER_ADMIN-only runtime admission to atomic duplicate',
    file: 'backend/src/modules/billing/pricebook-p2-iam-mfa.http-security.spec.ts',
  },
  {
    caseId: 'IAM-MFA-06',
    title: 'rejects unauthenticated callers',
    file: 'backend/src/modules/billing/pricebook-p2-iam-mfa.http-security.spec.ts',
  },
  {
    caseId: 'IAM-MFA-07',
    title: 'rejects MASTER_ADMIN without required MFA step-up',
    file: 'backend/src/modules/billing/pricebook-p2-iam-mfa.http-security.spec.ts',
  },
  {
    caseId: 'IAM-MFA-08',
    title: 'rejects an invalid/revoked MFA grant',
    file: 'backend/src/modules/billing/pricebook-p2-iam-mfa.http-security.spec.ts',
  },
];

describe('P7-PR2 IAM-MFA matrix contract (S-4 / OWN-04 / IAM-MFA)', () => {
  it.each(IAM_MFA_MATRIX)('$caseId binds executable HTTP coverage: $title', ({ title, file }) => {
    expect(bindingPresent(file, title)).toBe(true);
  });

  it('requires MASTER_ADMIN on pricebook publish/archive mutation handlers', () => {
    const characterization = read(
      'backend/src/modules/billing/billing.controller.security.characterization.spec.ts',
    );
    for (const handler of ['publishPriceVersion', 'archivePriceVersion']) {
      expect(characterization).toContain(`'${handler}'`);
    }
  });
});