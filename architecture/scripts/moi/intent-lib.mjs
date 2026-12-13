import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  ADMITTED_LITE_PLAN_SHA,
  INTENT_EVENT_SCHEMA_V1,
  INTENT_SCHEMA_V1,
  INTENTS_EVENTS_DIR,
  INTENTS_FIXTURES_DIR,
  INTENTS_RECORDS_DIR,
  MAX_DEFERRAL_BEFORE_ESCALATION,
  NATIVE_QUEUE_MAX_PENDING,
  TRUSTED_INTENT_WRITERS,
} from './intent-constants.mjs';

export const REQUEST_ID_UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SHA40 = /^[0-9a-f]{40}$/i;

/** @param {string} requestId */
export function assertValidRequestId(requestId) {
  if (!requestId || !REQUEST_ID_UUID_V4.test(requestId)) {
    throw new Error(`Invalid request_id (UUID v4 required): ${requestId ?? ''}`);
  }
}

/**
 * @param {string} [recordsDir]
 * @param {string} [eventsDir]
 */
export function resolveIntentDirs(recordsDir = INTENTS_RECORDS_DIR, eventsDir = INTENTS_EVENTS_DIR) {
  return { recordsDir, eventsDir };
}

/**
 * @param {object} record
 */
export function validateIntentRecord(record) {
  if (record.schema !== INTENT_SCHEMA_V1) {
    throw new Error(`Invalid intent schema: ${record.schema}`);
  }
  assertValidRequestId(record.request_id);
  if (!record.admitted_at || Number.isNaN(Date.parse(record.admitted_at))) {
    throw new Error('Invalid admitted_at');
  }
  if (!SHA40.test(record.admitted_plan_sha)) {
    throw new Error('Invalid admitted_plan_sha');
  }
  if (record.admitted_plan_sha !== ADMITTED_LITE_PLAN_SHA) {
    throw new Error(
      `admitted_plan_sha mismatch: got ${record.admitted_plan_sha} expected ${ADMITTED_LITE_PLAN_SHA}`,
    );
  }
  if (!Number.isInteger(record.pr_number) || record.pr_number < 1) {
    throw new Error('Invalid pr_number');
  }
  if (!SHA40.test(record.pr_head_sha)) {
    throw new Error('Invalid pr_head_sha');
  }
  if (!SHA40.test(record.base_sha)) {
    throw new Error('Invalid base_sha');
  }
  const pri = record.priority ?? 50;
  if (!Number.isInteger(pri) || pri < 0 || pri > 100) {
    throw new Error('Invalid priority');
  }
  if (!TRUSTED_INTENT_WRITERS.has(record.writer_login)) {
    throw new Error(`Untrusted intent writer: ${record.writer_login}`);
  }
  if (record.shadow_only !== true) {
    throw new Error('LITE-02 requires shadow_only=true on intent records');
  }
  return record;
}

/**
 * @param {object} event
 */
export function validateIntentEvent(event) {
  if (event.schema !== INTENT_EVENT_SCHEMA_V1) {
    throw new Error(`Invalid event schema: ${event.schema}`);
  }
  if (!REQUEST_ID_UUID_V4.test(event.event_id)) {
    throw new Error('Invalid event_id');
  }
  if (!REQUEST_ID_UUID_V4.test(event.request_id)) {
    throw new Error('Invalid request_id on event');
  }
  if (!event.occurred_at || Number.isNaN(Date.parse(event.occurred_at))) {
    throw new Error('Invalid occurred_at');
  }
  const allowed = new Set([
    'ADMITTED',
    'INTEGRATION_QUEUED',
    'INTEGRATION_STARTED',
    'SHADOW_ATTESTED',
    'NEEDS_RECONCILE',
    'MERGED',
    'CANCELED',
  ]);
  if (!allowed.has(event.type)) {
    throw new Error(`Invalid event type: ${event.type}`);
  }
  return event;
}

/**
 * @param {string} requestId
 * @param {string} recordsDir
 */
export function loadIntentRecord(requestId, recordsDir = INTENTS_RECORDS_DIR) {
  const file = path.join(recordsDir, `${requestId}.json`);
  if (!fs.existsSync(file)) {
    throw new Error(`Intent record missing: ${requestId}`);
  }
  const record = JSON.parse(fs.readFileSync(file, 'utf8'));
  return validateIntentRecord(record);
}

/**
 * @param {string} requestId
 * @param {string} eventsDir
 */
export function listIntentEvents(requestId, eventsDir = INTENTS_EVENTS_DIR) {
  const dir = path.join(eventsDir, requestId);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => validateIntentEvent(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))))
    .sort((a, b) => {
      const t = Date.parse(a.occurred_at) - Date.parse(b.occurred_at);
      if (t !== 0) return t;
      return a.event_id.localeCompare(b.event_id);
    });
}

/**
 * @param {string} requestId
 * @param {string} eventsDir
 */
export function effectiveIntentStatus(requestId, eventsDir = INTENTS_EVENTS_DIR) {
  const events = listIntentEvents(requestId, eventsDir);
  if (!events.length) return { type: 'ADMITTED', event: null };
  const last = events[events.length - 1];
  return { type: last.type, event: last };
}

/**
 * @param {object} record
 * @param {string} prHeadSha
 * @param {string} eventsDir
 */
export function isIntegrationIdempotent(record, prHeadSha, eventsDir = INTENTS_EVENTS_DIR) {
  const { type } = effectiveIntentStatus(record.request_id, eventsDir);
  if (type === 'MERGED' || type === 'SHADOW_ATTESTED') {
    return record.pr_head_sha === prHeadSha;
  }
  return false;
}

/**
 * @param {object} record
 * @param {object} event
 * @param {string} eventsDir
 */
export function appendIntentEvent(record, event, eventsDir = INTENTS_EVENTS_DIR) {
  validateIntentRecord(record);
  validateIntentEvent({ ...event, request_id: record.request_id });
  const dir = path.join(eventsDir, record.request_id);
  fs.mkdirSync(dir, { recursive: true });
  const dest = path.join(dir, `${event.event_id}.json`);
  if (fs.existsSync(dest)) {
    throw new Error(`Event id collision: ${event.event_id}`);
  }
  fs.writeFileSync(dest, `${JSON.stringify(event, null, 2)}\n`, 'utf8');
  return dest;
}

/**
 * @param {object} record
 * @param {string} recordsDir
 */
export function writeIntentRecord(record, recordsDir = INTENTS_RECORDS_DIR) {
  const validated = validateIntentRecord(record);
  fs.mkdirSync(recordsDir, { recursive: true });
  const dest = path.join(recordsDir, `${validated.request_id}.json`);
  if (fs.existsSync(dest)) {
    throw new Error(`Intent record already exists: ${validated.request_id}`);
  }
  fs.writeFileSync(dest, `${JSON.stringify(validated, null, 2)}\n`, 'utf8');
  return dest;
}

/**
 * Fairness: select next schedulable intents (MOI-AMD-001).
 * @param {object[]} records
 * @param {Map<string, object[]>} eventsByRequest
 */
export function selectNextIntents(records, eventsByRequest) {
  const eligible = [];
  for (const record of records) {
    const events = eventsByRequest.get(record.request_id) ?? [];
    const lastType = events.length ? events[events.length - 1].type : 'ADMITTED';
    if (lastType === 'CANCELED' || lastType === 'MERGED' || lastType === 'SHADOW_ATTESTED') {
      continue;
    }
    const deferrals = events.filter((e) => e.type === 'NEEDS_RECONCILE').length;
    if (deferrals >= MAX_DEFERRAL_BEFORE_ESCALATION) {
      continue;
    }
    eligible.push({
      record,
      admitted_at: record.admitted_at,
      priority: record.priority ?? 50,
      deferrals,
    });
  }
  eligible.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    const ta = Date.parse(a.admitted_at);
    const tb = Date.parse(b.admitted_at);
    if (ta !== tb) return ta - tb;
    return a.record.request_id.localeCompare(b.record.request_id);
  });
  return eligible.map((e) => e.record);
}

/**
 * Overflow: when native queue rejects runs, mark NEEDS_RECONCILE without deleting records.
 * @param {string[]} overflowedRequestIds
 * @param {string} reason
 * @param {string} eventsDir
 */
export function reconcileOverflowIntents(
  overflowedRequestIds,
  reason,
  eventsDir = INTENTS_EVENTS_DIR,
  recordsDir = INTENTS_RECORDS_DIR,
) {
  const out = [];
  for (const requestId of overflowedRequestIds) {
    const record = loadIntentRecord(requestId, recordsDir);
    const event = {
      schema: INTENT_EVENT_SCHEMA_V1,
      event_id: crypto.randomUUID(),
      request_id: requestId,
      occurred_at: new Date().toISOString(),
      type: 'NEEDS_RECONCILE',
      meta: {
        reason,
        preserved_admitted_at: record.admitted_at,
        native_queue_max: NATIVE_QUEUE_MAX_PENDING,
      },
    };
    out.push(appendIntentEvent(record, event, eventsDir));
  }
  return out;
}

/**
 * @param {string} requestId
 * @param {object} attestation
 * @param {string} outDir
 */
export function writeShadowAttestation(requestId, attestation, outDir) {
  const dir = path.join(outDir, requestId);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'shadow.json');
  fs.writeFileSync(file, `${JSON.stringify(attestation, null, 2)}\n`, 'utf8');
  return file;
}

/** Load all fixture records for CI. */
export function loadFixtureRecords(fixturesDir = INTENTS_FIXTURES_DIR) {
  if (!fs.existsSync(fixturesDir)) return [];
  return fs
    .readdirSync(fixturesDir)
    .filter((f) => f.endsWith('.json') && !f.includes('.event.'))
    .map((f) => validateIntentRecord(JSON.parse(fs.readFileSync(path.join(fixturesDir, f), 'utf8'))));
}