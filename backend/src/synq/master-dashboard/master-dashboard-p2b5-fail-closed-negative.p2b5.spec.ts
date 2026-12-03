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
    expect(res.stderr).toMatch(/evidence_missing_gates|no per-gate evidence/);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('INT15 — negative self-test subprocess rejects invalid manifests', () => {
    const res = runNode(['--negative-self-test']);
    expect(res.status).toBe(0);
    expect(res.stdout).toContain('NEGATIVE_SELF_TEST_PASS');
  });
});