import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'path';

const repoRoot = join(process.cwd(), '..');

const PHASE_EXIT_GATES = [
  'GATE_PHASE_P3_EXIT',
  'GATE_PHASE_P4_EXIT',
  'GATE_PHASE_P5_EXIT',
  'GATE_PHASE_P6_EXIT',
  'GATE_PHASE_P7_EXIT',
  'GATE_PHASE_P8_EXIT',
  'GATE_PHASE_P9_EXIT',
] as const;

describe('Master Dashboard P9-PR2 / GATE_PHASE_P9_EXIT', () => {
  it('all phase exit gates through P9 are registered in P2B.5 manifest', () => {
    const manifest = JSON.parse(
      readFileSync(
        join(repoRoot, 'backend/scripts/test/master-dashboard-p2b5-gate-suite-manifest.json'),
        'utf8',
      ),
    ) as { mandatoryGates: { id: string }[] };
    const ids = new Set(manifest.mandatoryGates.map((g) => g.id));
    for (const gateId of PHASE_EXIT_GATES) {
      expect(ids.has(gateId)).toBe(true);
    }
  });

  it('GATE_PHASE_P9_EXIT uses npmScript for structured jest report', () => {
    const manifest = JSON.parse(
      readFileSync(
        join(repoRoot, 'backend/scripts/test/master-dashboard-p2b5-gate-suite-manifest.json'),
        'utf8',
      ),
    ) as { mandatoryGates: { id: string; npmScript?: string }[] };
    const gate = manifest.mandatoryGates.find((g) => g.id === 'GATE_PHASE_P9_EXIT');
    expect(gate?.npmScript).toBe('test:master-dashboard-p9-phase-exit');
  });

  it('verify-p3-p9-acceptance-trace.sh passes (P9-CERT-03 rollup)', () => {
    const script = join(repoRoot, 'backend/scripts/test/verify-p3-p9-acceptance-trace.sh');
    expect(existsSync(script)).toBe(true);
    execSync(`bash ${script}`, { cwd: repoRoot, encoding: 'utf8', stdio: 'pipe' });
  });

  it('RELEASE_READY attestation documents BLOCKED_EXTERNAL financial row (P9-CERT-04)', () => {
    const path = join(
      repoRoot,
      'architecture/platform-admin/evidence/MASTER_DASHBOARD_V2_RELEASE_READY_ATTESTATION_2026-12-20.md',
    );
    expect(existsSync(path)).toBe(true);
    const body = readFileSync(path, 'utf8');
    expect(body).toMatch(/RELEASE_READY_AWAITING_OWNER_AUTHORIZATION/);
    expect(body).toMatch(/BLOCKED_EXTERNAL/);
    expect(body).toMatch(/BILLING_KPI_PRODUCER/);
  });
});