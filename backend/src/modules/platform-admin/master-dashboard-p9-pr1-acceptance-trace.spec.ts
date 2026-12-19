import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'path';

const repoRoot = join(process.cwd(), '..');

describe('Master Dashboard P9-PR1 / P9-CERT-01 acceptance trace harness', () => {
  it('verify-p3-p9-acceptance-trace.sh passes (100% P3–P8 inventory coverage)', () => {
    const script = join(repoRoot, 'backend/scripts/test/verify-p3-p9-acceptance-trace.sh');
    expect(existsSync(script)).toBe(true);
    execSync(`bash ${script}`, { cwd: repoRoot, encoding: 'utf8', stdio: 'pipe' });
  });

  it('P3–P8 acceptance trace registry is present and schema v1', () => {
    const tracePath = join(
      repoRoot,
      'architecture/platform-admin/plans/MASTER_DASHBOARD_V2_P3_P8_ACCEPTANCE_TRACE.json',
    );
    const doc = JSON.parse(readFileSync(tracePath, 'utf8')) as { schema: string };
    expect(doc.schema).toBe('master-dashboard.p3-p8.acceptance_trace.v1');
  });
});