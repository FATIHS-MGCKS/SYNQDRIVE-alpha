import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { buildIntegrationCandidate } from './integration-candidate.mjs';

function initRepo(root) {
  execSync('git init -b main', { cwd: root });
  execSync('git config user.email "moi@test.local"', { cwd: root });
  execSync('git config user.name "MOI Test"', { cwd: root });
  fs.writeFileSync(path.join(root, 'a.txt'), 'base\n');
  execSync('git add a.txt && git commit -m base', { cwd: root });
  const base = execSync('git rev-parse HEAD', { cwd: root, encoding: 'utf8' }).trim();
  execSync('git branch -M main', { cwd: root });
  execSync('git checkout main', { cwd: root });
  fs.writeFileSync(path.join(root, 'main-advance.txt'), 'advance\n');
  execSync('git add main-advance.txt && git commit -m advance-main', { cwd: root });
  execSync('git update-ref refs/remotes/origin/main HEAD', { cwd: root });
  execSync(`git checkout -b feature ${base}`, { cwd: root });
  fs.writeFileSync(path.join(root, 'b.txt'), 'feature\n');
  execSync('git add b.txt && git commit -m feature', { cwd: root });
  const head = execSync('git rev-parse HEAD', { cwd: root, encoding: 'utf8' }).trim();
  return { base, head };
}

test('integration candidate differs from raw head on merged feature', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'moi-int-cand-'));
  const { base, head } = initRepo(root);
  execSync('git config --unset user.name', { cwd: root });
  execSync('git config --unset user.email', { cwd: root });
  const result = buildIntegrationCandidate({
    prHeadSha: head,
    admittedBaseSha: base,
    repoRoot: root,
    fixtureMode: false,
  });
  assert.match(result.integration_candidate_sha, /^[0-9a-f]{40}$/i);
  assert.equal(result.base_freshness, 'MAIN_ADVANCED');
  assert.equal(result.equivalence.trees_match, false);
});