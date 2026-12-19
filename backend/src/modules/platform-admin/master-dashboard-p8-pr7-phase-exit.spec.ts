import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'path';

const repoRoot = join(process.cwd(), '..');

describe('Master Dashboard P8-PR7 / GATE_PHASE_P8_EXIT', () => {
  it('GATE_PHASE_P8_EXIT is registered in P2B.5 gate suite manifest', () => {
    const manifest = JSON.parse(
      readFileSync(
        join(repoRoot, 'backend/scripts/test/master-dashboard-p2b5-gate-suite-manifest.json'),
        'utf8',
      ),
    ) as { mandatoryGates: { id: string; shell?: string }[] };
    const gate = manifest.mandatoryGates.find((g) => g.id === 'GATE_PHASE_P8_EXIT');
    expect(gate).toBeTruthy();
    expect(gate?.shell).toMatch(/i18n:check:ci/);
    expect(gate?.shell).toMatch(/master-dashboard-v2-ia\.p8-pr1-nine-locale/);
    expect(gate?.shell).not.toMatch(/master-dashboard-p8-pr7-phase-exit/);
  });

  it('test:master-dashboard-p8-phase-exit npm script is registered', () => {
    const pkg = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };
    expect(pkg.scripts['test:master-dashboard-p8-phase-exit']).toContain(
      'master-dashboard-p8-pr7-phase-exit.spec.ts',
    );
    const listed = execSync('npm run test:master-dashboard-p8-phase-exit -- --listTests 2>/dev/null | wc -l', {
      cwd: process.cwd(),
      encoding: 'utf8',
      shell: '/bin/bash',
    });
    expect(Number(listed.trim())).toBeGreaterThan(0);
  });
});
