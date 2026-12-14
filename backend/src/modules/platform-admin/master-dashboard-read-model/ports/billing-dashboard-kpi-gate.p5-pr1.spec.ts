import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const repoRoot = join(process.cwd(), '..');
const gateScript = join(repoRoot, 'backend/scripts/ci/verify-billing-dashboard-kpi-gate.sh');

describe('P5-GATE-01 — verify-billing-dashboard-kpi-gate.sh', () => {
  it('passes in consumer_prep mode with pinned contract SHA', () => {
    const out = execFileSync('bash', [gateScript], {
      cwd: repoRoot,
      env: {
        ...process.env,
        BILLING_DASHBOARD_KPI_GATE_MODE: 'consumer_prep',
      },
      encoding: 'utf8',
    });
    expect(out).toContain('PASS');
  });

  it('passes consumer_prep with producer binding required when billing module registers producer', () => {
    const out = execFileSync('bash', [gateScript], {
      cwd: repoRoot,
      env: {
        ...process.env,
        BILLING_DASHBOARD_KPI_GATE_MODE: 'consumer_prep',
        BILLING_KPI_PRODUCER_BINDING_REQUIRED: '1',
        BILLING_KPI_CONTRACT_SHA256: '74b238ff7a2f1ae56b8424685aadd08f9fe24f21e35103f24e9b02c638c229f7',
      },
      encoding: 'utf8',
    });
    expect(out).toContain('PASS');
  });

  it('fails producer_required mode when producer not admitted', () => {
    expect(() =>
      execFileSync('bash', [gateScript], {
        cwd: repoRoot,
        env: {
          ...process.env,
          BILLING_DASHBOARD_KPI_GATE_MODE: 'producer_required',
          BILLING_KPI_PRODUCER_ADMITTED: '0',
        },
        encoding: 'utf8',
      }),
    ).toThrow();
  });
});