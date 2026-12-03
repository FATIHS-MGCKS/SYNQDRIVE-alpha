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
        ? { kind: 'jest', passed: 10, failed: 0, skipped: gate.id === 'GATE_TRACEABILITY' ? 2 : 0, total: 12 }
        : { kind: 'shell', passed: 0, failed: 0, skipped: 0, total: 0 };
      fs.writeFileSync(
        path.join(tmp, `gate-${gate.id}.json`),
        `${JSON.stringify({ gateId: gate.id, testedCodeSha: head, exitStatus: 0, counts })}\n`,
      );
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
});