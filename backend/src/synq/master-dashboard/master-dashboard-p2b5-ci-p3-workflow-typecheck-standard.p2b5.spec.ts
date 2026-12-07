/**
 * OD-CI-04 repository-wide typecheck standardization (STD01–STD07, STD09–STD10).
 */
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';

const REPO_ROOT = path.resolve(__dirname, '../../../../');
const typecheckDir = path.join(REPO_ROOT, 'backend/scripts/typecheck');

describe('master-dashboard P2B.5 CI P3 workflow typecheck standard (OD-CI-04)', () => {
  it('STD01–STD03 — inventory exists and validator passes', () => {
    const invPath = path.join(typecheckDir, 'workflow-typecheck-inventory.json');
    expect(fs.existsSync(invPath)).toBe(true);
    const inv = JSON.parse(fs.readFileSync(invPath, 'utf8'));
    expect(inv.canonicalAuthority.npmScript).toBe('typecheck:bounded:ci');
    const migrated = inv.consumers.filter((c: { classification: string }) => c.classification === 'MIGRATE');
    expect(migrated.length).toBeGreaterThanOrEqual(4);
    const out = execFileSync(process.execPath, [path.join(typecheckDir, 'validate-workflow-typecheck-standard.mjs')], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    });
    expect(out).toMatch(/WORKFLOW_TYPECHECK_STANDARD_OK/);
  });

  it('STD07 — preserved specialized contracts documented', () => {
    const inv = JSON.parse(
      fs.readFileSync(path.join(typecheckDir, 'workflow-typecheck-inventory.json'), 'utf8'),
    );
    const preserve = inv.consumers.filter((c: { classification: string }) => c.classification === 'PRESERVE');
    const ids = preserve.map((p: { id: string }) => p.id);
    expect(ids).toEqual(expect.arrayContaining(['vsi03-p2c-postgres-integration', 'usr-p3a-postgres-ci', 'document-intake-v2-verify']));
  });
});