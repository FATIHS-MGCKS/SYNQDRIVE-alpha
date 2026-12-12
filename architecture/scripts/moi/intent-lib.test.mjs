import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import crypto from 'node:crypto';
import {
  ADMITTED_LITE_PLAN_SHA,
} from './intent-constants.mjs';
import {
  appendIntentEvent,
  effectiveIntentStatus,
  isIntegrationIdempotent,
  loadIntentRecord,
  reconcileOverflowIntents,
  selectNextIntents,
  validateIntentRecord,
  writeIntentRecord,
} from './intent-lib.mjs';

function sampleRecord(requestId = crypto.randomUUID()) {
  return {
    schema: 'moi.merge.intent.v1',
    request_id: requestId,
    admitted_at: '2026-12-12T10:00:00Z',
    admitted_plan_sha: ADMITTED_LITE_PLAN_SHA,
    pr_number: 9999,
    pr_head_sha: 'a'.repeat(40),
    base_sha: 'b'.repeat(40),
    priority: 50,
    dependency_request_ids: [],
    writer_login: 'FATIHS-MGCKS',
    shadow_only: true,
  };
}

test('rejects untrusted writer', () => {
  const r = sampleRecord();
  r.writer_login = 'evil-user';
  assert.throws(() => validateIntentRecord(r), /Untrusted intent writer/);
});

test('intent record survives cancel simulation (durability)', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'moi-intent-'));
  const recordsDir = path.join(tmp, 'records');
  const eventsDir = path.join(tmp, 'events');
  const record = sampleRecord();
  writeIntentRecord(record, recordsDir);
  appendIntentEvent(
    record,
    {
      schema: 'moi.merge.intent.event.v1',
      event_id: crypto.randomUUID(),
      request_id: record.request_id,
      occurred_at: '2026-12-12T10:01:00Z',
      type: 'INTEGRATION_STARTED',
      meta: { simulated_cancel: true },
    },
    eventsDir,
  );
  reconcileOverflowIntents(
    [record.request_id],
    'queue_overflow_simulation',
    eventsDir,
    recordsDir,
  );
  assert.ok(fs.existsSync(path.join(recordsDir, `${record.request_id}.json`)));
  const { type } = effectiveIntentStatus(record.request_id, eventsDir);
  assert.equal(type, 'NEEDS_RECONCILE');
  const reloaded = loadIntentRecord(record.request_id, recordsDir);
  assert.equal(reloaded.admitted_at, record.admitted_at);
});

test('fairness orders by priority then admitted_at', () => {
  const r1 = sampleRecord(crypto.randomUUID());
  r1.admitted_at = '2026-12-12T09:00:00Z';
  r1.priority = 10;
  const r2 = sampleRecord(crypto.randomUUID());
  r2.admitted_at = '2026-12-12T11:00:00Z';
  r2.priority = 90;
  const events = new Map();
  const picked = selectNextIntents([r1, r2], events);
  assert.equal(picked[0].request_id, r2.request_id);
});

test('idempotency after SHADOW_ATTESTED', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'moi-intent-'));
  const recordsDir = path.join(tmp, 'records');
  const eventsDir = path.join(tmp, 'events');
  const record = sampleRecord();
  writeIntentRecord(record, recordsDir);
  appendIntentEvent(
    record,
    {
      schema: 'moi.merge.intent.event.v1',
      event_id: crypto.randomUUID(),
      request_id: record.request_id,
      occurred_at: '2026-12-12T10:05:00Z',
      type: 'SHADOW_ATTESTED',
      meta: {},
    },
    eventsDir,
  );
  assert.equal(
    isIntegrationIdempotent(record, record.pr_head_sha, eventsDir),
    true,
  );
});