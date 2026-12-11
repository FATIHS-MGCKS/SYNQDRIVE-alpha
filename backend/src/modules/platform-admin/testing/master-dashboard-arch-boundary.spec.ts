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
    const st = statSync(full);
    if (st.isDirectory()) {
      files.push(...collectTsFiles(full));
      continue;
    }
    if (entry.endsWith('.ts') && !entry.endsWith('.spec.ts')) {
      files.push(full);
    }
  }
  return files;
}

function importLines(source: string): string[] {
  return source
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('import '));
}

describe('master-dashboard-arch-boundary (P3-ARC-01, P3-ARC-02)', () => {
  const readModelSources = collectTsFiles(readModelRoot);

  it('read-model tree exists with a single composer class', () => {
    const composerFiles = readModelSources.filter((path) =>
      readFileSync(path, 'utf8').includes('class MasterDashboardReadModelComposer'),
    );
    expect(composerFiles).toHaveLength(1);
  });

  it('forbids Rental domain imports in master-dashboard-read-model', () => {
    const violations: string[] = [];
    for (const file of readModelSources) {
      const rel = file.replace(`${repoRoot}/`, '');
      for (const line of importLines(readFileSync(file, 'utf8'))) {
        if (
          /modules\/rental|\/rental\//.test(line) ||
          line.includes("from '../rental") ||
          line.includes('from "../../rental')
        ) {
          violations.push(`${rel}: ${line}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it('forbids direct Billing business-service imports in read-model (port-only at P5)', () => {
    const forbidden = [/billing-admin\.service/, /BillingAdminService/];
    const violations: string[] = [];
    for (const file of readModelSources) {
      const rel = file.replace(`${repoRoot}/`, '');
      const content = readFileSync(file, 'utf8');
      for (const line of importLines(content)) {
        if (forbidden.some((re) => re.test(line))) {
          violations.push(`${rel}: ${line}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it('forbids legacy dashboard projection helpers inside read-model', () => {
    const forbidden = [
      'platform-operational-status.projection',
      './platform-dashboard.service',
      '../platform-dashboard.service',
    ];
    const violations: string[] = [];
    for (const file of readModelSources) {
      const rel = file.replace(`${repoRoot}/`, '');
      for (const line of importLines(readFileSync(file, 'utf8'))) {
        if (forbidden.some((needle) => line.includes(needle))) {
          violations.push(`${rel}: ${line}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it('P3-ARC-03: Platform Ops must not import legacy module-local projection shim', () => {
    const opsPath = join(repoRoot, 'backend/src/modules/platform-admin/platform-ops.service.ts');
    const opsSource = readFileSync(opsPath, 'utf8');
    expect(opsSource).not.toContain("from './platform-operational-status.projection'");
    expect(opsSource).toContain('platform-operational-dashboard-projection');
  });
});