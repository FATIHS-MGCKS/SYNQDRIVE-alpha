import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateLiveQueueSamples } from './live-queue-certify.mjs';

test('live queue certify accepts serialized completion', () => {
  const samples = [];
  let t = 1_000;
  for (let slot = 0; slot < 12; slot += 1) {
    samples.push({ slot, queued_at: t, completed_at: t + 1 });
    t += 2;
  }
  const out = evaluateLiveQueueSamples(samples);
  assert.equal(out.certification, 'LIVE_QUEUE_PASS');
  assert.equal(out.serialized_evidence, true);
});