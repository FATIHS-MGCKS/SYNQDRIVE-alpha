/**
 * FIX04 / INT15 — executable fail-closed proofs (not manifest declaration alone).
 */
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const REPO_ROOT = path.resolve(__dirname, '../../../../');
const ORCHESTRATOR = path.join(REPO_ROOT, 'backend/scripts/test/master-dashboard-p2b5-gate-orchestrator.mjs');
const EXEC_GATE = path.join(REPO_ROOT, 'backend/scripts/test/master-dashboard-p2b5-exec-gate.sh');
const GUARD = path.join(REPO_ROOT, 'backend/scripts/test/master-dashboard-p2b5-disposable-infra-guard.sh');

function runNode(args: string[]) {
  return spawnSync('node', [ORCHESTRATOR, ...args], { cwd: REPO_ROOT, encoding: 'utf8' });
}

describe('P2B.5 fail-closed negative certification', () => {
  it('INT15 — rejects empty mandatory gate manifest', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p2b5-empty-'));
    const manifest = path.join(tmp, 'bad.json');
    fs.writeFileSync(
      manifest,
      JSON.stringify({
        schemaVersion: 2,
        mandatoryGates: [],
        aggregateGate: { ciJob: 'ci-gate', requiresJobs: ['x'] },
        expectedPlaywrightCases: 67,
        expectedScreenshotManifest: 64,
      }),
    );
    const res = runNode(['--validate', '--manifest', manifest]);
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/mandatoryGates must be non-empty/);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('INT15 — rejects duplicate gate ids', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p2b5-dup-'));
    const manifest = path.join(tmp, 'bad.json');
    fs.writeFileSync(
      manifest,
      JSON.stringify({
        schemaVersion: 2,
        mandatoryGates: [
          { id: 'GATE_A', shell: 'true' },
          { id: 'GATE_A', shell: 'true' },
        ],
        aggregateGate: { ciJob: 'ci-gate', requiresJobs: ['x'] },
        expectedPlaywrightCases: 67,
        expectedScreenshotManifest: 64,
      }),
    );
    const res = runNode(['--validate', '--manifest', manifest]);
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/duplicate gate id/);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('INT15 — unknown gate id fails exec-gate with actionable error', () => {
    const res = spawnSync('bash', [EXEC_GATE, 'GATE_DOES_NOT_EXIST'], { cwd: REPO_ROOT, encoding: 'utf8' });
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/unknown gate id/);
  });

  it('INT15 — disposable infra guard rejects production DATABASE_URL host', () => {
    const res = spawnSync('bash', [GUARD], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      env: { ...process.env, DATABASE_URL: 'postgresql://u:p@app.synqdrive.eu:5432/synqdrive_ci_ephemeral' },
    });
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).not.toContain('postgresql://');
  });

  it('INT15 — disposable infra guard rejects reserved production database name on loopback', () => {
    const res = spawnSync('bash', [GUARD], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      env: {
        ...process.env,
        DATABASE_URL: 'postgresql://synqdrive:synqdrive@127.0.0.1:5432/synqdrive?schema=public',
      },
    });
    expect(res.status).toBeGreaterThan(0);
  });

  it('INT15 — evidence validation fails when mandatory gate records are missing', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p2b5-ev-'));
    const res = runNode(['--validate-evidence', tmp]);
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/evidence_missing_gates|evidence_missing_all_gate_records/);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('INT15 — evidence validation rejects SHA mismatch', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p2b5-ev-sha-'));
    const head = spawnSync('git', ['-C', REPO_ROOT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
    fs.writeFileSync(
      path.join(tmp, 'gate-GATE_TRACEABILITY.json'),
      `${JSON.stringify({
        gateId: 'GATE_TRACEABILITY',
        testedCodeSha: '0'.repeat(40),
        exitStatus: 0,
        counts: { kind: 'jest', passed: 20, failed: 0, skipped: 0, total: 20 },
      })}\n`,
    );
    const res = runNode(['--validate-evidence', tmp]);
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/evidence_missing_gates|evidence_sha_mismatch/);
    fs.rmSync(tmp, { recursive: true, force: true });
    expect(head.length).toBeGreaterThan(10);
  });

  it('INT15 — evidence validation rejects skipped mandatory tests', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p2b5-ev-skip-'));
    const manifest = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, 'backend/scripts/test/master-dashboard-p2b5-gate-suite-manifest.json'), 'utf8'),
    );
    const head = spawnSync('git', ['-C', REPO_ROOT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
    const contract = JSON.parse(
      fs.readFileSync(
        path.join(REPO_ROOT, 'architecture/platform-admin/evidence/MASTER_DASHBOARD_P2B5_INTEGRATED_CERTIFICATION_CONTRACT.json'),
        'utf8',
      ),
    );
    const intTitles = (contract.integratedAdversarial ?? []).map(
      (row: { bindings?: { title: string }[] }) => row.bindings?.[0]?.title,
    ).filter(Boolean) as string[];
    for (const gate of manifest.mandatoryGates) {
      const needsCounts = ![
        'GATE_EXECUTION_AUTHORITY',
        'GATE_MODULE_REGISTRY',
        'GATE_TYPECHECK',
        'GATE_PRODUCTION_BUILD',
        'GATE_NEST_BOOT',
        'GATE_RELEASE_ISOLATION',
        'GATE_I18N_AUTHORITY',
      ].includes(gate.id);
      const pending = gate.id === 'GATE_TRACEABILITY' ? 2 : 0;
      const total =
        gate.id === 'GATE_INTEGRATED_ADVERSARIAL' ? intTitles.length : gate.id === 'GATE_TRACEABILITY' ? 12 : 10;
      const passed =
        gate.id === 'GATE_INTEGRATED_ADVERSARIAL' ? intTitles.length : total - pending;
      const counts = needsCounts
        ? {
            kind: 'jest-json',
            passed,
            failed: 0,
            skipped: pending,
            total,
            success: true,
          }
        : { kind: 'shell', passed: 0, failed: 0, skipped: 0, total: 0 };
      fs.writeFileSync(
        path.join(tmp, `gate-${gate.id}.json`),
        `${JSON.stringify({
          gateId: gate.id,
          testedCodeSha: head,
          exitStatus: 0,
          counts,
          structuredReportRelative: needsCounts ? `reports/${gate.id}.jest.json` : undefined,
        })}\n`,
      );
      if (needsCounts) {
        const reports = path.join(tmp, 'reports');
        fs.mkdirSync(reports, { recursive: true });
        const pending = gate.id === 'GATE_TRACEABILITY' ? 2 : 0;
        const assertionResults =
          gate.id === 'GATE_INTEGRATED_ADVERSARIAL'
            ? intTitles.map((title: string) => ({ title, status: 'passed' }))
            : [];
        const passed = gate.id === 'GATE_INTEGRATED_ADVERSARIAL' ? intTitles.length : 12 - pending;
        fs.writeFileSync(
          path.join(reports, `${gate.id}.jest.json`),
          `${JSON.stringify({
            numTotalTests: gate.id === 'GATE_INTEGRATED_ADVERSARIAL' ? intTitles.length : 12,
            numPassedTests: passed,
            numFailedTests: 0,
            numPendingTests: pending,
            numTodoTests: 0,
            success: gate.id !== 'GATE_TRACEABILITY',
            testResults: [{ assertionResults }],
          })}\n`,
        );
      }
    }
    const res = runNode(['--validate-evidence', tmp]);
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/evidence_tests_skipped/);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('INT15 — negative self-test subprocess rejects invalid manifests', () => {
    const res = runNode(['--negative-self-test']);
    expect(res.status).toBe(0);
    expect(res.stdout).toContain('NEGATIVE_SELF_TEST_PASS');
  });

  it('INT15 — rejects stdout-derived (non-JSON) test counts', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p2b5-ev-stdout-'));
    const manifest = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, 'backend/scripts/test/master-dashboard-p2b5-gate-suite-manifest.json'), 'utf8'),
    );
    const head = spawnSync('git', ['-C', REPO_ROOT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
    for (const gate of manifest.mandatoryGates) {
      const needsCounts = ![
        'GATE_EXECUTION_AUTHORITY',
        'GATE_MODULE_REGISTRY',
        'GATE_TYPECHECK',
        'GATE_PRODUCTION_BUILD',
        'GATE_NEST_BOOT',
        'GATE_RELEASE_ISOLATION',
        'GATE_I18N_AUTHORITY',
      ].includes(gate.id);
      const counts = needsCounts
        ? { kind: 'jest', passed: 5, failed: 0, skipped: 0, total: 5 }
        : { kind: 'shell', passed: 0, failed: 0, skipped: 0, total: 0 };
      fs.writeFileSync(
        path.join(tmp, `gate-${gate.id}.json`),
        `${JSON.stringify({ gateId: gate.id, testedCodeSha: head, exitStatus: 0, counts })}\n`,
      );
    }
    const res = runNode(['--validate-evidence', tmp]);
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/evidence_non_structured_test_counts|evidence_structured_report_path_missing/);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('INT15 — rejects duplicate gate evidence records after merge', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p2b5-ev-dup-gate-'));
    const head = spawnSync('git', ['-C', REPO_ROOT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
    fs.writeFileSync(
      path.join(tmp, 'gate-GATE_TRACEABILITY.json'),
      `${JSON.stringify({ gateId: 'GATE_TRACEABILITY', testedCodeSha: head, exitStatus: 0 })}\n`,
    );
    fs.writeFileSync(
      path.join(tmp, 'gate-GATE_TRACEABILITY-2.json'),
      `${JSON.stringify({ gateId: 'GATE_TRACEABILITY', testedCodeSha: head, exitStatus: 0 })}\n`,
    );
    const res = runNode(['--validate-evidence', tmp]);
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/evidence_duplicate_gate:GATE_TRACEABILITY/);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('INT15 — rejects CI run identity mismatch across gate records', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p2b5-ev-ciid-'));
    const manifest = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, 'backend/scripts/test/master-dashboard-p2b5-gate-suite-manifest.json'), 'utf8'),
    );
    const head = spawnSync('git', ['-C', REPO_ROOT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
    let i = 0;
    for (const gate of manifest.mandatoryGates) {
      const needsCounts = ![
        'GATE_EXECUTION_AUTHORITY',
        'GATE_MODULE_REGISTRY',
        'GATE_TYPECHECK',
        'GATE_PRODUCTION_BUILD',
        'GATE_NEST_BOOT',
        'GATE_RELEASE_ISOLATION',
        'GATE_I18N_AUTHORITY',
      ].includes(gate.id);
      const counts = needsCounts
        ? { kind: 'jest-json', passed: 1, failed: 0, skipped: 0, total: 1, success: true }
        : { kind: 'shell', passed: 0, failed: 0, skipped: 0, total: 0 };
      const reports = path.join(tmp, 'reports');
      fs.mkdirSync(reports, { recursive: true });
      if (needsCounts) {
        fs.writeFileSync(
          path.join(reports, `${gate.id}.jest.json`),
          `${JSON.stringify({
            numTotalTests: 1,
            numPassedTests: 1,
            numFailedTests: 0,
            numPendingTests: 0,
            numTodoTests: 0,
            success: true,
            testResults: [],
          })}\n`,
        );
      }
      fs.writeFileSync(
        path.join(tmp, `gate-${gate.id}.json`),
        `${JSON.stringify({
          gateId: gate.id,
          testedCodeSha: head,
          exitStatus: 0,
          counts,
          ciRunIdentity: i === 0 ? '111:1' : '222:1',
          structuredReportRelative: needsCounts
            ? `reports/${gate.id}.jest.json`
            : undefined,
        })}\n`,
      );
      i += 1;
    }
    const res = runNode(['--validate-evidence', tmp]);
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/evidence_ci_run_identity_mismatch/);
    fs.rmSync(tmp, { recursive: true, force: true });
  });
});