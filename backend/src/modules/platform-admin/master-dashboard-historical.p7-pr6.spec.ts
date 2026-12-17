import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'path';
import { SINGLETON_GLOBAL_SCHEDULER_NAMES } from '@shared/scheduler-leader/scheduler-leader.registry';

const repoRoot = join(process.cwd(), '..');

describe('Master Dashboard P7-PR6 scheduler leadership / GATE_PHASE_P7_EXIT', () => {
  const historicalSchedulers = [
    'master_dashboard_historical_agg',
    'master_dashboard_historical_retention',
    'master_dashboard_historical_backfill',
  ] as const;

  it('P7-SCHED-01 — historical schedulers are SINGLETON_GLOBAL (leader-guarded)', () => {
    for (const name of historicalSchedulers) {
      expect(SINGLETON_GLOBAL_SCHEDULER_NAMES).toContain(name);
    }
  });

  it('GATE_PHASE_P7_EXIT is registered in P2B.5 gate suite manifest', () => {
    const manifest = JSON.parse(
      readFileSync(
        join(repoRoot, 'backend/scripts/test/master-dashboard-p2b5-gate-suite-manifest.json'),
        'utf8',
      ),
    ) as { mandatoryGates: { id: string }[] };
    const ids = manifest.mandatoryGates.map((g) => g.id);
    expect(ids).toContain('GATE_PHASE_P7_EXIT');
  });

  it('GATE_PHASE_P7_EXIT npm script lists P7 specs including scheduler leadership', () => {
    const pkg = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };
    const script = pkg.scripts['test:master-dashboard-p7-phase-exit'];
    expect(script).toBeTruthy();
    expect(script).toContain('master-dashboard-historical.p7-pr6.spec.ts');
    expect(script).toContain(
      'master-dashboard-historical-scheduler-leadership.p7-pr6.integration.spec.ts',
    );
    const listed = execSync('npm run test:master-dashboard-p7-phase-exit -- --listTests 2>/dev/null | wc -l', {
      cwd: process.cwd(),
      encoding: 'utf8',
      shell: '/bin/bash',
    });
    expect(Number(listed.trim())).toBeGreaterThan(0);
  });

  it('P7-SCHED-01 ephemeral scheduler leadership script is registered', () => {
    const pkg = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };
    expect(pkg.scripts['test:master-dashboard-p7-pr6-scheduler-leadership']).toMatch(
      /master-dashboard-historical-p7-pr6-scheduler-leadership-ephemeral/,
    );
  });
});