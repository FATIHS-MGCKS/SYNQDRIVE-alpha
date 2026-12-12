#!/usr/bin/env node
/**
 * Verifies moi-merge-integration workflow declares native queue: max (documented capability).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { INTEGRATION_CONCURRENCY_GROUP, NATIVE_QUEUE_MAX_PENDING } from './intent-constants.mjs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const WORKFLOW = path.resolve(
  SCRIPT_DIR,
  '../../../.github/workflows/moi-merge-integration.yml',
);

export function auditQueueCapability() {
  if (!fs.existsSync(WORKFLOW)) {
    throw new Error(`Missing workflow: ${WORKFLOW}`);
  }
  const text = fs.readFileSync(WORKFLOW, 'utf8');
  if (!text.includes(`group: ${INTEGRATION_CONCURRENCY_GROUP}`)) {
    throw new Error(`Missing concurrency group ${INTEGRATION_CONCURRENCY_GROUP}`);
  }
  if (!text.includes('queue: max')) {
    throw new Error('Missing queue: max on integration workflow');
  }
  if (/cancel-in-progress:\s*true/.test(text)) {
    throw new Error('cancel-in-progress must not be set with queue: max');
  }
  if (text.includes('gh pr merge') || text.includes('pulls.merge')) {
    throw new Error('Integration workflow must not invoke merge API in LITE-02');
  }
  console.log(
    `queue-capability-audit: PASS group=${INTEGRATION_CONCURRENCY_GROUP} queue=max documented_max=${NATIVE_QUEUE_MAX_PENDING}`,
  );
}

const isMain =
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMain) {
  try {
    auditQueueCapability();
  } catch (e) {
    console.error(`queue-capability-audit: FAIL ${e.message}`);
    process.exit(1);
  }
}