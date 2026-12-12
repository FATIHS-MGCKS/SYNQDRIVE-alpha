#!/usr/bin/env node
/**
 * LITE-04 local certification harness — simulates ≥10 concurrent workstream intents
 * without privileged merge or live GitHub load (tabletop).
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { NATIVE_QUEUE_MAX_PENDING, ADMITTED_LITE_PLAN_SHA } from './intent-constants.mjs';
import {
  appendIntentEvent,
  listIntentEvents,
  reconcileOverflowIntents,
  selectNextIntents,
  validateIntentRecord,
  writeIntentRecord,
} from './intent-lib.mjs';
import { assertPrivilegedMergeAllowed } from './mode-lib.mjs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const MOI_ROOT = path.resolve(SCRIPT_DIR, '../../merge-orchestration-infrastructure');
const EVIDENCE_OUT = path.join(
  MOI_ROOT,
  'evidence/LITE04_10WS_HARNESS_RESULT.json',
);

function buildRecord(index) {
  const requestId = crypto.randomUUID();
  const admitted = new Date(Date.UTC(2026, 11, 12, 10, 0, index)).toISOString();
  return {
    schema: 'moi.merge.intent.v1',
    request_id: requestId,
    admitted_at: admitted,
    admitted_plan_sha: ADMITTED_LITE_PLAN_SHA,
    pr_number: 2600 + index,
    pr_head_sha: crypto.randomBytes(20).toString('hex'),
    base_sha: crypto.randomBytes(20).toString('hex'),
    priority: 50,
    writer_login: 'FATIHS-MGCKS',
    shadow_only: true,
  };
}

function main() {
  const tmpRoot = fs.mkdtempSync(path.join('/tmp', 'moi-lite04-'));
  const recordsDir = path.join(tmpRoot, 'records');
  const eventsDir = path.join(tmpRoot, 'events');
  fs.mkdirSync(recordsDir, { recursive: true });
  fs.mkdirSync(eventsDir, { recursive: true });

  const WORKSTREAM_COUNT = 12;
  const records = [];
  for (let i = 0; i < WORKSTREAM_COUNT; i += 1) {
    const rec = buildRecord(i);
    validateIntentRecord(rec);
    writeIntentRecord(rec, recordsDir);
    records.push(rec);
  }

  const eventsByRequest = new Map();
  for (const rec of records) {
    eventsByRequest.set(rec.request_id, listIntentEvents(rec.request_id, eventsDir));
  }

  const firstWave = selectNextIntents(records, eventsByRequest);
  if (firstWave.length !== WORKSTREAM_COUNT) {
    throw new Error(`LITE04-LOAD: expected ${WORKSTREAM_COUNT} eligible, got ${firstWave.length}`);
  }

  const schedulableOrder = firstWave.map((r) => r.request_id);
  for (let i = 1; i < schedulableOrder.length; i += 1) {
    const prev = records.find((r) => r.request_id === schedulableOrder[i - 1]);
    const cur = records.find((r) => r.request_id === schedulableOrder[i]);
    if (Date.parse(prev.admitted_at) > Date.parse(cur.admitted_at)) {
      throw new Error('LITE04-FAIRNESS: admission age ordering violated');
    }
  }

  const overflowIds = records
    .slice(NATIVE_QUEUE_MAX_PENDING, NATIVE_QUEUE_MAX_PENDING + 3)
    .map((r) => r.request_id);
  reconcileOverflowIntents(overflowIds, 'cert_harness_overflow', eventsDir, recordsDir);

  for (const requestId of overflowIds) {
    const events = listIntentEvents(requestId, eventsDir);
  const last = events[events.length - 1];
    if (last.type !== 'NEEDS_RECONCILE') {
      throw new Error(`LITE04-OVERFLOW: expected NEEDS_RECONCILE for ${requestId}`);
    }
    if (!fs.existsSync(path.join(recordsDir, `${requestId}.json`))) {
      throw new Error('LITE04-INTENT-DURABILITY: record deleted on overflow');
    }
  }

  try {
    assertPrivilegedMergeAllowed('certification-harness');
    throw new Error('LITE04-MODE: privileged merge must fail closed');
  } catch (e) {
    if (!String(e.message).includes('privileged merge denied')) {
      throw e;
    }
  }

  const report = {
    schema: 'moi.certification.harness.v1',
    package: 'LITE-04',
    generated_at: new Date().toISOString(),
    workstream_count: WORKSTREAM_COUNT,
    native_queue_max: NATIVE_QUEUE_MAX_PENDING,
    overflow_simulated: overflowIds.length,
    scenarios: {
      'LITE04-10WS': 'PASS',
      'LITE04-LOAD': 'PASS',
      'LITE04-FAIRNESS': 'PASS',
      'LITE04-OVERFLOW': 'PASS',
      'LITE04-INTENT-DURABILITY': 'PASS',
      'LITE04-MODE': 'PASS',
    },
    owner_gated_pending: [
      'LITE04-EXCLUSIVE',
      'LITE04-RULE',
      'LITE04-GOV',
      'LITE04-COST runtime meters',
    ],
    schedulable_order_sample: schedulableOrder.slice(0, 5),
  };

  fs.writeFileSync(EVIDENCE_OUT, `${JSON.stringify(report, null, 2)}\n`);
  console.log(`certification-harness: OK ws=${WORKSTREAM_COUNT} evidence=${EVIDENCE_OUT}`);
}

main();