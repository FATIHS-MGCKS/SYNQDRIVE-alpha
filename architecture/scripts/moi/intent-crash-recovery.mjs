#!/usr/bin/env node
/**
 * Crash recovery for in-flight merge intents (NEEDS_RECONCILE / stale INTEGRATION_STARTED).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { INTENTS_EVENTS_DIR, INTENTS_RECORDS_DIR } from './intent-constants.mjs';
import {
  appendIntentEvent,
  effectiveIntentStatus,
  loadIntentRecord,
  listIntentEvents,
} from './intent-lib.mjs';

const DEFAULT_STALE_MS = 4 * 60 * 60 * 1000;

function listRecordIds(recordsDir) {
  if (!fs.existsSync(recordsDir)) return [];
  return fs
    .readdirSync(recordsDir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.replace(/\.json$/, ''));
}

/**
 * @param {{
 *   recordsDir?: string;
 *   eventsDir?: string;
 *   staleMs?: number;
 *   dryRun?: boolean;
 * }} opts
 */
export function recoverStaleIntents(opts = {}) {
  const recordsDir = opts.recordsDir ?? INTENTS_RECORDS_DIR;
  const eventsDir = opts.eventsDir ?? INTENTS_EVENTS_DIR;
  const staleMs = opts.staleMs ?? DEFAULT_STALE_MS;
  const dryRun = opts.dryRun === true;
  const now = Date.now();
  const actions = [];

  for (const requestId of listRecordIds(recordsDir)) {
    const record = loadIntentRecord(requestId, recordsDir);
    const { type, event } = effectiveIntentStatus(requestId, eventsDir);
    if (type !== 'INTEGRATION_STARTED' || !event?.occurred_at) continue;

    const age = now - Date.parse(event.occurred_at);
    if (age < staleMs) continue;

    const recovery = {
      schema: 'moi.merge.intent.event.v1',
      event_id: crypto.randomUUID(),
      request_id: requestId,
      occurred_at: new Date().toISOString(),
      type: 'NEEDS_RECONCILE',
      meta: {
        reason: 'stale_integration_started',
        prior_event_id: event.event_id,
        stale_ms: age,
        preserved_admitted_at: record.admitted_at,
      },
    };

    if (!dryRun) {
      appendIntentEvent(record, recovery, eventsDir);
    }
    actions.push({ requestId, recovery });
  }

  return { recovered: actions.length, actions };
}

function main() {
  const dryRun = process.env.MOI_RECOVERY_DRY_RUN === '1';
  const result = recoverStaleIntents({ dryRun });
  console.log(
    `moi-intent-crash-recovery: recovered=${result.recovered} dry_run=${dryRun}`,
  );
}

if (process.argv[1]?.endsWith('intent-crash-recovery.mjs')) {
  main();
}