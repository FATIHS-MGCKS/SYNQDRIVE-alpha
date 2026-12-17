import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const repoRoot = join(process.cwd(), '..');
const gateScript = join(repoRoot, 'backend/scripts/ci/verify-billing-dashboard-kpi-gate.sh');

describe('BILLING-KPI-PR6 — verify-billing-dashboard-kpi-gate producer_required', () => {
  it('passes producer_required when admission is ADMITTED and producer admitted flag is set', () => {
    const out = execFileSync('bash', [gateScript], {
      cwd: repoRoot,
      env: {
        ...process.env,
        BILLING_DASHBOARD_KPI_GATE_MODE: 'producer_required',
        BILLING_KPI_PRODUCER_ADMITTED: '1',
        BILLING_KPI_PRODUCER_BINDING_REQUIRED: '1',
        BILLING_KPI_CONTRACT_SHA256: '74b238ff7a2f1ae56b8424685aadd08f9fe24f21e35103f24e9b02c638c229f7',
      },
      encoding: 'utf8',
    });
    expect(out).toContain('PASS');
    expect(out).toContain('producer_required');
  });
});