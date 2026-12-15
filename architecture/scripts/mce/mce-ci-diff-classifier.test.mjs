import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyChangedPaths,
  classifyPrDiff,
} from './mce-ci-diff-classifier.mjs';

test('registry table edit forces full matrix', () => {
  const r = classifyChangedPaths([
    'architecture/SYNQDRIVE_RENTAL_ARCHITECTURE.md',
  ]);
  assert.equal(r.p2b5_matrix, 'full');
  assert.equal(r.module_registry_required, true);
});

test('hm evidence-only docs_fast', () => {
  const r = classifyChangedPaths([
    'architecture/high-mobility/evidence/P3_NOTE.md',
  ]);
  assert.equal(r.p2b5_matrix, 'docs_fast');
  assert.equal(r.module_registry_required, false);
});

test('hidden backend change forces full', () => {
  const r = classifyChangedPaths([
    'architecture/high-mobility/evidence/x.md',
    'backend/package.json',
  ]);
  assert.equal(r.p2b5_matrix, 'full');
});

test('workflow edit forces full', () => {
  const r = classifyChangedPaths(['.github/workflows/ci.yml']);
  assert.equal(r.p2b5_matrix, 'full');
});

test('unknown architecture path fails closed to unknown', () => {
  const r = classifyChangedPaths(['architecture/tankstellenerkennung/foo.md']);
  assert.equal(r.p2b5_matrix, 'unknown');
  assert.equal(r.module_registry_required, true);
});

test('non-PR event is full matrix', () => {
  const r = classifyPrDiff({ event: 'push' });
  assert.equal(r.p2b5_matrix, 'full');
});