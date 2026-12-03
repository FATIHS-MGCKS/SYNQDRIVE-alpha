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
    expect(res.status).not.toBe(0);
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
          { id: 'GATE_A', npmScript: 'test' },
          { id: 'GATE_A', npmScript: 'test' },
        ],
        aggregateGate: { ciJob: 'ci-gate', requiresJobs: ['x'] },
        expectedPlaywrightCases: 67,
        expectedScreenshotManifest: 64,
      }),
    );
    const res = runNode(['--validate', '--manifest', manifest]);
    expect(res.status).not.toBe(0);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('INT15 — unknown gate id fails exec-gate (propagates non-zero)', () => {
    const res = spawnSync('bash', [EXEC_GATE, 'GATE_DOES_NOT_EXIST'], { cwd: REPO_ROOT, encoding: 'utf8' });
    expect(res.status).not.toBe(0);
  });

  it('INT15 — disposable infra guard rejects non-loopback DATABASE_URL', () => {
    const guard = path.join(REPO_ROOT, 'backend/scripts/test/master-dashboard-p2b5-disposable-infra-guard.sh');
    const res = spawnSync('bash', [guard], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      env: { ...process.env, DATABASE_URL: 'postgresql://u:p@app.synqdrive.eu:5432/prod' },
    });
    expect(res.status).not.toBe(0);
  });
});