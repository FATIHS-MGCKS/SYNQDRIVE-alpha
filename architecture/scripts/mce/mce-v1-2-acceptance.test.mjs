import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { mergePackageJsonObjects } from './mce-package-json-merge.mjs';
import { regeneratePinnedSha256Manifests } from './mce-sha256-manifest-regen.mjs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '../../..');
const MERGE_CLI = path.join(SCRIPT_DIR, 'mce-package-json-merge.mjs');

test('parallel non-overlapping backend script keys merge', () => {
  const base = { scripts: { test: 'jest', shared: 'echo' } };
  const ours = { scripts: { test: 'jest', shared: 'echo', 'test:hm:a': 'jest hm-a' } };
  const theirs = { scripts: { test: 'jest', shared: 'echo', 'test:hm:b': 'jest hm-b' } };
  const merged = mergePackageJsonObjects(base, ours, theirs);
  assert.equal(merged.scripts['test:hm:a'], 'jest hm-a');
  assert.equal(merged.scripts['test:hm:b'], 'jest hm-b');
});

test('semantic conflict on same script key fails closed', () => {
  assert.throws(() =>
    mergePackageJsonObjects(
      { scripts: { x: '1' } },
      { scripts: { x: '2' } },
      { scripts: { x: '3' } },
    ),
  );
});

test('production-database-guard manifest matches backend/package.json', () => {
  const pkgSha = spawnSync('sha256sum', [path.join(REPO_ROOT, 'backend/package.json')], {
    encoding: 'utf8',
  })
    .stdout.split(/\s+/)[0]
    .trim();
  const manifestLine = fs
    .readFileSync(
      path.join(
        REPO_ROOT,
        'backend/scripts/ops/contracts/production-database-guard-bundle.manifest.sha256',
      ),
      'utf8',
    )
    .split('\n')
    .find((l) => l.includes('backend/package.json'));
  assert.ok(manifestLine?.startsWith(pkgSha), `manifest pin drift: pkg=${pkgSha} line=${manifestLine}`);
});

test('manifest regen dry-run is deterministic id list', () => {
  const a = regeneratePinnedSha256Manifests({ dryRun: true, repoRoot: REPO_ROOT });
  const b = regeneratePinnedSha256Manifests({ dryRun: true, repoRoot: REPO_ROOT });
  assert.deepEqual(a, b);
  assert.ok(a.includes('production-database-guard-bundle'));
});

test('CLI file merge matches API', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mce-pkg-'));
  const basePath = path.join(dir, 'base.json');
  const oursPath = path.join(dir, 'ours.json');
  const theirsPath = path.join(dir, 'theirs.json');
  const outPath = path.join(dir, 'out.json');
  fs.writeFileSync(basePath, JSON.stringify({ scripts: { a: '1' } }));
  fs.writeFileSync(oursPath, JSON.stringify({ scripts: { a: '1', b: '2' } }));
  fs.writeFileSync(theirsPath, JSON.stringify({ scripts: { a: '1', c: '3' } }));
  const r = spawnSync(process.execPath, [MERGE_CLI, basePath, oursPath, theirsPath, outPath], {
    encoding: 'utf8',
  });
  assert.equal(r.status, 0, r.stderr);
  const merged = JSON.parse(fs.readFileSync(outPath, 'utf8'));
  assert.equal(merged.scripts.b, '2');
  assert.equal(merged.scripts.c, '3');
});