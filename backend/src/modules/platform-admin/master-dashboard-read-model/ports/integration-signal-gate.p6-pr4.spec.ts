import { execSync } from 'child_process';
import { join } from 'path';

const repoRoot = join(process.cwd(), '..');
const gateScript = join(repoRoot, 'backend/scripts/ci/verify-master-dashboard-hm-signal-gate.sh');

describe('P6-GATE-HM — verify-master-dashboard-hm-signal-gate.sh', () => {
  it('consumer_prep PASS with pinned contract SHA', () => {
    const contractPath = join(
      repoRoot,
      'architecture/platform-admin/contracts/master-dashboard-v2/integration-signal-port.v1.md',
    );
    const pinnedSha = execSync(`sha256sum "${contractPath}"`, { encoding: 'utf8' }).trim().split(/\s+/)[0];
    const out = execSync(
      `HM_MASTER_DASHBOARD_SIGNAL_GATE_MODE=consumer_prep HM_INTEGRATION_SIGNAL_CONTRACT_SHA256=${pinnedSha} bash "${gateScript}"`,
      { encoding: 'utf8', cwd: join(repoRoot, 'backend') },
    );
    expect(out).toContain('verify-master-dashboard-hm-signal-gate: PASS');
  });

  it('producer_required fails closed without HM_MASTER_DASHBOARD_SIGNAL_PRODUCER_ADMITTED', () => {
    expect(() =>
      execSync(`HM_MASTER_DASHBOARD_SIGNAL_GATE_MODE=producer_required bash "${gateScript}"`, {
        encoding: 'utf8',
        cwd: join(repoRoot, 'backend'),
      }),
    ).toThrow();
  });
});