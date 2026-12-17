import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  classifyMergeability,
  mergeTreeConflicts,
  suggestRecoveryPaths,
} from './mce-mergeability.mjs';
import { cancelObsoleteCiRuns } from './mce-cancel-obsolete-ci.mjs';

import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '../../..');

test('UNRELATED_MAIN_ADVANCEMENT when merge-tree clean and main advanced', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mce-unrelated-'));
  const run = (cmd) => execSync(cmd, { cwd: dir, encoding: 'utf8' }).trim();
  run('git init -q && git config user.email t@test && git config user.name t');
  fs.writeFileSync(path.join(dir, 'a.txt'), '1\n');
  run('git add a.txt && git commit -q -m base');
  run('git branch -M main');
  const oldMain = run('git rev-parse HEAD');
  run('git checkout -q -b feature');
  fs.writeFileSync(path.join(dir, 'b.txt'), 'feature\n');
  run('git add b.txt && git commit -q -m feature');
  const head = run('git rev-parse HEAD');
  run('git checkout -q main');
  fs.writeFileSync(path.join(dir, 'c.txt'), 'main\n');
  run('git add c.txt && git commit -q -m main-tip');
  const r = classifyMergeability({
    repoRoot: dir,
    headSha: head,
    baseSha: 'main',
    githubMergeable: true,
    githubMergeableState: 'behind',
    mainAdvanced: true,
    skipFetch: true,
  });
  assert.equal(r.state, 'UNRELATED_MAIN_ADVANCEMENT');
  void oldMain;
});

test('UNKNOWN when head sha invalid', () => {
  const r = classifyMergeability({
    repoRoot: REPO_ROOT,
    headSha: 'not-a-sha',
    githubMergeable: null,
  });
  assert.equal(r.state, 'UNKNOWN');
});

test('VERIFIED_CONFLICT when github mergeable false', () => {
  const head = execSync('git rev-parse HEAD', { cwd: REPO_ROOT, encoding: 'utf8' }).trim();
  const r = classifyMergeability({
    repoRoot: REPO_ROOT,
    headSha: head,
    githubMergeable: false,
    githubMergeableState: 'dirty',
  });
  assert.equal(r.state, 'VERIFIED_CONFLICT');
});

test('synthetic git repo detects merge conflict', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mce-merge-'));
  const run = (cmd) => execSync(cmd, { cwd: dir, encoding: 'utf8' }).trim();
  run('git init -q');
  run('git config user.email t@test');
  run('git config user.name t');
  fs.writeFileSync(path.join(dir, 'f.txt'), 'base\n');
  run('git add f.txt && git commit -q -m base');
  run('git branch -M main');
  const base = run('git rev-parse HEAD');
  run('git checkout -q -b feature');
  fs.writeFileSync(path.join(dir, 'f.txt'), 'ours\n');
  run('git add f.txt && git commit -q -m ours');
  const head = run('git rev-parse HEAD');
  run('git checkout -q main');
  fs.writeFileSync(path.join(dir, 'f.txt'), 'theirs\n');
  run('git add f.txt && git commit -q -m theirs');
  const tree = mergeTreeConflicts(dir, head, 'main');
  assert.equal(tree.hasConflict, true);
  void base;
});

test('cancel rejects without authorization', async () => {
  const prev = process.env.MCE_CI_CANCEL_AUTHORIZED;
  delete process.env.MCE_CI_CANCEL_AUTHORIZED;
  const r = await cancelObsoleteCiRuns({
    owner: 'o',
    repo: 'r',
    token: 'x',
    pullNumber: 1,
    obsoleteHeadSha: 'a'.repeat(40),
  });
  assert.equal(r.status, 'REJECTED');
  if (prev) process.env.MCE_CI_CANCEL_AUTHORIZED = prev;
});

test('cancel rejects foreign branch', async () => {
  process.env.MCE_CI_CANCEL_AUTHORIZED = '1';
  const r = await cancelObsoleteCiRuns({
    owner: 'FATIHS-MGCKS',
    repo: 'SYNQDRIVE-alpha',
    token: '',
    pullNumber: 2778,
    obsoleteHeadSha: '4135773579b0a251f4427b6ebc52681ddc638555',
    expectedBranch: 'wrong-branch-name',
    allowHeadDrift: true,
  });
  assert.equal(r.status, 'REJECTED');
  delete process.env.MCE_CI_CANCEL_AUTHORIZED;
});

test('preflight script exits 0 on clean main tip', () => {
  execSync('node architecture/scripts/mce/mce-certification-preflight.mjs --json', {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
});

test('recovery hints for package.json conflict path', () => {
  const hints = suggestRecoveryPaths({
    state: 'VERIFIED_CONFLICT',
    conflicting_paths: ['backend/package.json'],
  });
  assert.ok(hints.some((h) => h.includes('packages')));
});