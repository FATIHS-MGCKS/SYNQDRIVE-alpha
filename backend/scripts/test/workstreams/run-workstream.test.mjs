import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { resolveBackendRoot, resolveRepoRoot } from './run-workstream.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const RUNNER = path.join(DIR, 'run-workstream.mjs');
const REPO_ROOT = path.resolve(DIR, '../../../..');
const BACKEND_ROOT = path.resolve(DIR, '../../..');

test('unknown workstream fails closed', () => {
  const r = spawnSync(process.execPath, [RUNNER, '--workstream', 'not-registered'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /unknown workstream/i);
});

test('unknown suite fails closed', () => {
  const r = spawnSync(process.execPath, [RUNNER, '--workstream', 'mce-pilot', '--suite', 'no-such'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /unknown suite/i);
});

test('--list includes mce-pilot', () => {
  const r = spawnSync(process.execPath, [RUNNER, '--list'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /mce-pilot/);
});

test('resolveBackendRoot points at backend package.json', () => {
  assert.equal(resolveBackendRoot(DIR), BACKEND_ROOT);
  assert.ok(fs.existsSync(path.join(resolveBackendRoot(DIR), 'package.json')));
  assert.ok(fs.existsSync(path.join(resolveRepoRoot(DIR), 'architecture')));
});

test('npmScript suite runs from test:workstream pilot', () => {
  const r = spawnSync(
    process.execPath,
    [RUNNER, '--workstream', 'mce-pilot', '--suite', 'npm-script-smoke'],
    { cwd: BACKEND_ROOT, encoding: 'utf8' },
  );
  assert.equal(r.status, 0, r.stderr || r.stdout);
});