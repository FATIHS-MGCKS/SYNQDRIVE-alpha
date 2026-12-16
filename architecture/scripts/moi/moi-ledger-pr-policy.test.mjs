import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  MCE_RECONCILE_ADMISSION_REL,
  parseReconcileAdmission,
  resolveValidateMode,
} from './moi-ledger-pr-policy.mjs';
import { REPO_ROOT } from './ledger-constants.mjs';
import {
  loadAndValidateAllEvents,
  renderGeneratedRows,
  sortEvents,
} from './ledger-lib.mjs';

test('parseReconcileAdmission rejects label-only style unauthorized payload', () => {
  assert.throws(() =>
    parseReconcileAdmission(
      JSON.stringify({
        schema: 'mce.ledger.reconcile.admission.v1',
        operation: 'MCE_LEDGER_RECONCILE',
        authorized: false,
        label: 'moi-reconcile',
      }),
    ),
  );
});

test('parseReconcileAdmission accepts minimal authorized reconcile', () => {
  const admission = parseReconcileAdmission(
    JSON.stringify({
      schema: 'mce.ledger.reconcile.admission.v1',
      operation: 'MCE_LEDGER_RECONCILE',
      authorized: true,
    }),
  );
  assert.equal(admission.authorized, true);
});

test('resolveValidateMode matches PR diff (fragments-only vs reconcile)', (t) => {
  if (!process.env.CI) {
    t.skip('requires git history');
  }
  const admissionPath = path.join(REPO_ROOT, MCE_RECONCILE_ADMISSION_REL);
  const mode = resolveValidateMode({ event: 'pull_request' });
  if (fs.existsSync(admissionPath)) {
    assert.equal(mode.mode, 'reconcile');
  } else {
    assert.equal(mode.mode, 'fragments-only');
  }
});

test('parallel fragment union proof fixture', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mce-ledger-union-'));
  const eventsDir = path.join(tmp, 'events');
  const mk = (ws, id, suffix) => {
    const dir = path.join(eventsDir, ws, '2026-12');
    fs.mkdirSync(dir, { recursive: true });
    const row = Array(12).fill('cell');
    row[0] = suffix;
    fs.writeFileSync(
      path.join(dir, `${id}.json`),
      JSON.stringify({
        schema: 'moi.ledger.event.v1',
        event_id: id,
        workstream_id: ws,
        occurred_at: '2026-12-15T12:00:00Z',
        type: 'MILESTONE',
        payload: { row },
        refs: [],
      }),
    );
  };
  mk('MCE-A', 'a1111111-1111-4111-8111-111111111111', 'BRANCH-A');
  mk('MCE-B', 'b2222222-2222-4222-8222-222222222222', 'BRANCH-B');
  const events = sortEvents(loadAndValidateAllEvents(eventsDir));
  assert.equal(events.length, 2);
  assert.ok(renderGeneratedRows(events).includes('BRANCH-A'));
  assert.ok(renderGeneratedRows(events).includes('BRANCH-B'));
});