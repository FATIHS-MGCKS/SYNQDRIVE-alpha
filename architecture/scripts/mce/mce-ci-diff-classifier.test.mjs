import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyChangedPaths,
  classifyPrDiff,
  isNonAuthorityLedgerFragment,
} from './mce-ci-diff-classifier.mjs';

test('registry table edit forces full matrix', () => {
  const r = classifyChangedPaths([
    'architecture/SYNQDRIVE_RENTAL_ARCHITECTURE.md',
  ]);
  assert.equal(r.p2b5_matrix, 'full');
  assert.equal(r.p2b5_heavy_matrix_required, true);
});

test('hm evidence-only docs_fast', () => {
  const r = classifyChangedPaths([
    'architecture/high-mobility/evidence/P3_NOTE.md',
  ]);
  assert.equal(r.p2b5_matrix, 'docs_fast');
  assert.equal(r.p2b5_heavy_matrix_required, false);
});

test('ledger fragment json only evidence_ledger_fast', () => {
  const p =
    'architecture/merge-orchestration-infrastructure/ledger/events/HM/2026-12/a.json';
  assert.equal(isNonAuthorityLedgerFragment(p), true);
  const r = classifyChangedPaths([p]);
  assert.equal(r.p2b5_matrix, 'evidence_ledger_fast');
  assert.equal(r.module_registry_required, false);
});

test('evidence plus ledger fragment combined fast path', () => {
  const r = classifyChangedPaths([
    'architecture/high-mobility/evidence/HM_NOTE.md',
    'architecture/merge-orchestration-infrastructure/ledger/events/HM/2026-12/b.json',
  ]);
  assert.equal(r.p2b5_matrix, 'evidence_ledger_fast');
});

test('progress ledger forces full even with fragments', () => {
  const r = classifyChangedPaths([
    'architecture/platform-reorientation/PROGRESS_LEDGER.md',
    'architecture/merge-orchestration-infrastructure/ledger/events/HM/2026-12/c.json',
  ]);
  assert.equal(r.p2b5_matrix, 'full');
});

test('authority CURRENT_STATE outside evidence forces unknown', () => {
  const r = classifyChangedPaths([
    'architecture/high-mobility/CURRENT_STATE.md',
  ]);
  assert.equal(r.p2b5_matrix, 'unknown');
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
});

test('non-PR event is full matrix', () => {
  const r = classifyPrDiff({ event: 'push' });
  assert.equal(r.p2b5_matrix, 'full');
});