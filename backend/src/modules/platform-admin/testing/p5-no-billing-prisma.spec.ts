import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';

const repoRoot = join(process.cwd(), '..');
const readModelRoot = join(
  repoRoot,
  'backend/src/modules/platform-admin/master-dashboard-read-model',
);

/** Sole sanctioned Billing module import in read-model (BILLING-KPI-PR1 port adapter; no billing Prisma). */
const BILLING_KPI_PRODUCER_ADAPTER_REL =
  'backend/src/modules/platform-admin/master-dashboard-read-model/ports/billing-dashboard-kpi-producer.adapter.ts';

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
      const isProducerPortAdapter = rel === BILLING_KPI_PRODUCER_ADAPTER_REL;
      for (const needle of forbidden) {
        if (content.includes(needle)) {
          if (needle === "from '@modules/billing" && isProducerPortAdapter) {
            continue;
          }
          violations.push(`${rel}: contains ${needle}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });
});