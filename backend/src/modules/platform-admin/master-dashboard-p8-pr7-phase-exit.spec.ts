import { readFileSync } from 'node:fs';
import { join } from 'path';

const repoRoot = join(process.cwd(), '..');

describe('Master Dashboard P8-PR7 / GATE_PHASE_P8_EXIT', () => {
  it('GATE_PHASE_P8_EXIT is registered as npmScript (structured jest report)', () => {
    const manifest = JSON.parse(
      readFileSync(
        join(repoRoot, 'backend/scripts/test/master-dashboard-p2b5-gate-suite-manifest.json'),
        'utf8',
      ),
    ) as { mandatoryGates: { id: string; npmScript?: string; shell?: string }[] };
    const gate = manifest.mandatoryGates.find((g) => g.id === 'GATE_PHASE_P8_EXIT');
    expect(gate).toBeTruthy();
    expect(gate?.npmScript).toBe('test:master-dashboard-p8-phase-exit');
    expect(gate?.shell).toBeUndefined();
  });

  it('P8-I18N rollup is enforced on GATE_FRONTEND_DASHBOARD + GATE_I18N_AUTHORITY', () => {
    const manifest = JSON.parse(
      readFileSync(
        join(repoRoot, 'backend/scripts/test/master-dashboard-p2b5-gate-suite-manifest.json'),
        'utf8',
      ),
    ) as { mandatoryGates: { id: string; shell?: string }[] };
    const frontend = manifest.mandatoryGates.find((g) => g.id === 'GATE_FRONTEND_DASHBOARD');
    const i18n = manifest.mandatoryGates.find((g) => g.id === 'GATE_I18N_AUTHORITY');
    expect(frontend?.shell).toMatch(/master-dashboard-v2-executive\.p8-pr2-nine-locale/);
    expect(frontend?.shell).toMatch(/master-dashboard-v2-historical\.p8-pr6-nine-locale/);
    expect(i18n?.shell).toMatch(/i18n:check:ci/);
  });

  it('test:master-dashboard-p8-phase-exit npm script targets jest wiring spec', () => {
    const pkg = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };
    expect(pkg.scripts['test:master-dashboard-p8-phase-exit']).toMatch(
      /master-dashboard-p8-pr7-phase-exit\.spec\.ts/,
    );
  });
});