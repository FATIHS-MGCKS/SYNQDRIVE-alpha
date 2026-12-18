import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

test('governance CI gate passes on pass entry', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'moi-gov-gate-'));
  const rel = 'gate-fixture.json';
  const abs = path.join(tmp, rel);
  fs.writeFileSync(
    abs,
    JSON.stringify({
      head_sha: 'local',
      checks: { 'moi-ledger-validate': { status: 'pass' } },
    }),
  );
  const gateUrl = pathToFileURL(
    path.join(repoRoot, 'architecture/scripts/moi/moi-governance-ci-gate.mjs'),
  ).href;
  const { execFileSync } = await import('node:child_process');
  execFileSync('node', [new URL(gateUrl).pathname, 'moi-ledger-validate'], {
    cwd: repoRoot,
    env: { ...process.env, MOI_GOVERNANCE_CI_RESULTS_REL: abs },
    stdio: 'pipe',
  });
});

test('governance CI gate fails on fail entry', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'moi-gov-gate-'));
  const abs = path.join(tmp, 'gate-fixture.json');
  fs.writeFileSync(
    abs,
    JSON.stringify({
      head_sha: 'local',
      checks: { 'moi-security-validate': { status: 'fail', message: 'x' } },
    }),
  );
  const gatePath = path.join(repoRoot, 'architecture/scripts/moi/moi-governance-ci-gate.mjs');
  const { execFileSync } = await import('node:child_process');
  assert.throws(
    () =>
      execFileSync('node', [gatePath, 'moi-security-validate'], {
        cwd: repoRoot,
        env: { ...process.env, MOI_GOVERNANCE_CI_RESULTS_REL: abs },
        stdio: 'pipe',
      }),
    /x/,
  );
});