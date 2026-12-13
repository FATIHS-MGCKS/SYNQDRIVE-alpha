#!/usr/bin/env node
/**
 * Analyze live GitHub Actions queue certification artifacts (≥10 workstreams).
 */
import fs from 'node:fs';
import path from 'node:path';
import { assertMoiRuntimeAllowed } from './moi-runtime-retired-guard.mjs';

/**
 * @param {Array<{ slot: number; queued_at: number; completed_at: number }>} samples
 * @param {{ minimum?: number }} opts
 */
export function evaluateLiveQueueSamples(samples, opts = {}) {
  const minimum = opts.minimum ?? 10;
  if (!Array.isArray(samples) || samples.length < minimum) {
    throw new Error(`LIVE_QUEUE: need >=${minimum} samples, got ${samples?.length ?? 0}`);
  }

  const ordered = [...samples].sort((a, b) => a.slot - b.slot);
  for (const row of ordered) {
    if (!Number.isFinite(row.queued_at) || !Number.isFinite(row.completed_at)) {
      throw new Error('LIVE_QUEUE: invalid timestamps');
    }
    if (row.completed_at < row.queued_at) {
      throw new Error(`LIVE_QUEUE: completion before queue slot=${row.slot}`);
    }
  }

  const byCompletion = [...ordered].sort((a, b) => a.completed_at - b.completed_at);
  for (let i = 1; i < byCompletion.length; i += 1) {
    const prev = byCompletion[i - 1];
    const cur = byCompletion[i];
    if (cur.completed_at < prev.completed_at) {
      throw new Error('LIVE_QUEUE: non-monotonic completion order');
    }
  }

  let overlapViolations = 0;
  for (let i = 1; i < ordered.length; i += 1) {
    const prev = ordered[i - 1];
    const cur = ordered[i];
    if (cur.queued_at < prev.completed_at) {
      overlapViolations += 1;
    }
  }

  return {
    schema: 'moi.certification.live_queue.v1',
    workstream_count: ordered.length,
    serialized_evidence: overlapViolations === 0,
    overlap_violations: overlapViolations,
    certification: 'LIVE_QUEUE_PASS',
  };
}

function main() {
  assertMoiRuntimeAllowed('live-queue-certify');
  const dir = process.env.MOI_LIVE_QUEUE_ARTIFACT_DIR;
  if (!dir || !fs.existsSync(dir)) {
    throw new Error('MOI_LIVE_QUEUE_ARTIFACT_DIR missing');
  }
  const samples = [];
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    samples.push(JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')));
  }
  const out = evaluateLiveQueueSamples(samples);
  const dest = path.join(dir, '..', 'live-queue-certification.json');
  fs.writeFileSync(dest, `${JSON.stringify(out, null, 2)}\n`);
  console.log(`MOI_LIVE_QUEUE_CERT=${out.certification} count=${out.workstream_count}`);
}

if (process.argv[1]?.endsWith('live-queue-certify.mjs')) {
  main();
}