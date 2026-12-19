import { existsSync, readFileSync } from 'node:fs';
import { join } from 'path';

const repoRoot = join(process.cwd(), '..');

describe('Master Dashboard P8-PR7 / GATE_PHASE_P8_EXIT', () => {
  it('GATE_PHASE_P8_EXIT is registered in P2B.5 gate suite manifest', () => {
    const manifest = JSON.parse(
      readFileSync(
        join(repoRoot, 'backend/scripts/test/master-dashboard-p2b5-gate-suite-manifest.json'),
        'utf8',
      ),
    ) as { mandatoryGates: { id: string; npmScript?: string }[] };
    const gate = manifest.mandatoryGates.find((g) => g.id === 'GATE_PHASE_P8_EXIT');
    expect(gate).toBeTruthy();
    expect(gate?.npmScript).toBe('test:master-dashboard-p8-phase-exit');
  });

  it('test:master-dashboard-p8-phase-exit gate script covers jest wiring + P8 nine-locale rollup', () => {
    const pkg = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };
    expect(pkg.scripts['test:master-dashboard-p8-phase-exit']).toContain(
      'master-dashboard-p8-phase-exit-gate.sh',
    );
    const gateScript = join(repoRoot, 'backend/scripts/test/master-dashboard-p8-phase-exit-gate.sh');
    expect(existsSync(gateScript)).toBe(true);
    const body = readFileSync(gateScript, 'utf8');
    expect(body).toMatch(/master-dashboard-p8-pr7-phase-exit\.spec\.ts/);
    expect(body).toMatch(/i18n:check:ci/);
    expect(body).toMatch(/master-dashboard-v2-ia\.p8-pr1-nine-locale/);
  });
});