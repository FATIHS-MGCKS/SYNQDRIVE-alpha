import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyDiffEntries,
  classifyPrDiff,
  isLedgerFragmentPath,
  validateFastPathFileContent,
} from './mce-ci-diff-classifier.mjs';

const FRAG = (id = 'a') =>
  `architecture/merge-orchestration-infrastructure/ledger/events/HM/2026-12/${id}.json`;

const FRAG_BODY = JSON.stringify({
  schema: 'moi.ledger.event.v1',
  event_id: '11111111-1111-4111-8111-111111111111',
  workstream_id: 'HM',
  occurred_at: '2026-12-16T12:00:00Z',
  type: 'MILESTONE',
  payload: { row: Array(12).fill('x') },
  refs: [],
});

test('dogfood: classifier path forces full', () => {
  const r = classifyDiffEntries([
    { path: 'architecture/scripts/mce/mce-ci-diff-classifier.mjs', status: 'M' },
  ]);
  assert.equal(r.p2b5_matrix, 'full');
});

test('ledger fragment modify forces full', () => {
  const r = classifyDiffEntries([{ path: FRAG(), status: 'M' }], {
    readFileAtHead: () => FRAG_BODY,
  });
  assert.equal(r.p2b5_matrix, 'full');
});

test('ledger fragment add with valid content fast path', () => {
  const r = classifyDiffEntries([{ path: FRAG(), status: 'A' }], {
    readFileAtHead: () => FRAG_BODY,
  });
  assert.equal(r.p2b5_matrix, 'evidence_ledger_fast');
});

test('admission content in evidence json forces full', () => {
  const p = 'architecture/high-mobility/evidence/x.json';
  const r = classifyDiffEntries([{ path: p, status: 'A' }], {
    readFileAtHead: () =>
      JSON.stringify({ schema: 'mce.ledger.reconcile.admission.v2', authorized: true }),
  });
  assert.equal(r.p2b5_matrix, 'full');
});

test('unknown path fail-closed heavy required', () => {
  const r = classifyDiffEntries([
    { path: 'architecture/tankstellenerkennung/foo.md', status: 'A' },
  ]);
  assert.equal(r.p2b5_matrix, 'unknown');
  assert.equal(r.p2b5_heavy_matrix_required, true);
});

test('registry table edit forces full', () => {
  const r = classifyDiffEntries([
    { path: 'architecture/SYNQDRIVE_RENTAL_ARCHITECTURE.md', status: 'M' },
  ]);
  assert.equal(r.p2b5_matrix, 'full');
});

test('validateFastPathFileContent rejects frozen snapshot marker', () => {
  const v = validateFastPathFileContent(
    'architecture/high-mobility/evidence/n.md',
    'touch MOI_LEDGER_FROZEN_SNAPSHOT',
  );
  assert.equal(v.ok, false);
});

test('non-PR event is full matrix', () => {
  const r = classifyPrDiff({ event: 'push' });
  assert.equal(r.p2b5_matrix, 'full');
});