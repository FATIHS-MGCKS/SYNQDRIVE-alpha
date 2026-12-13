import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';

const repoRoot = join(process.cwd(), '..');
const readModelRoot = join(
  repoRoot,
  'backend/src/modules/platform-admin/master-dashboard-read-model',
);

function collectTsFiles(dir: string): string[] {
  const entries = readdirSync(dir);
  const files: string[] = [];
  for (const entry of entries) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      files.push(...collectTsFiles(full));
      continue;
    }
    if (entry.endsWith('.ts') && !entry.endsWith('.spec.ts')) {
      files.push(full);
    }
  }
  return files;
}

describe('P5-PR1 — no billing Prisma models in read-model (P5-GATE-01)', () => {
  it('forbids @prisma/client billing enums/models imports in read-model sources', () => {
    const forbidden = [
      'StripeCatalogMapping',
      'BillingSubscription',
      'BillingInvoice',
      'PriceBook',
      'from \'@modules/billing',
      'billing-admin.service',
    ];
    const violations: string[] = [];
    for (const file of collectTsFiles(readModelRoot)) {
      const rel = file.replace(`${repoRoot}/`, '');
      const content = readFileSync(file, 'utf8');
      for (const needle of forbidden) {
        if (content.includes(needle)) {
          violations.push(`${rel}: contains ${needle}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });
});