#!/usr/bin/env node
/**
 * MCE V1.4 — emit one mandatory GitHub check identity from shared bundle results.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VALID = new Set([
  'moi-ledger-validate',
  'moi-security-validate',
  'moi-certification-validate',
  'moi-ledger-render',
]);

const checkId = process.argv[2];
if (!checkId || !VALID.has(checkId)) {
  console.error(
    `moi-governance-ci-gate: usage: node moi-governance-ci-gate.mjs <${[...VALID].join('|')}>`,
  );
  process.exit(2);
}

const resultsRel =
  process.env.MOI_GOVERNANCE_CI_RESULTS_REL ||
  'architecture/scripts/moi/moi-governance-ci-results.json';
const resultsPath = path.resolve(resultsRel);

if (!fs.existsSync(resultsPath)) {
  console.error(`moi-governance-ci-gate: missing bundle results at ${resultsRel}`);
  process.exit(1);
}

/** @type {{ head_sha?: string, checks?: Record<string, { status: string, message?: string }> }} */
let payload;
try {
  payload = JSON.parse(fs.readFileSync(resultsPath, 'utf8'));
} catch (err) {
  console.error(`moi-governance-ci-gate: invalid JSON: ${err.message || err}`);
  process.exit(1);
}

const inActions = process.env.GITHUB_ACTIONS === 'true';
const expectedSha = process.env.GITHUB_SHA;
if (inActions) {
  if (!expectedSha || !/^[0-9a-f]{40}$/i.test(expectedSha)) {
    console.error('moi-governance-ci-gate: GITHUB_SHA missing or invalid in Actions');
    process.exit(1);
  }
  if (!payload.head_sha || payload.head_sha !== expectedSha) {
    console.error(
      `moi-governance-ci-gate: head_sha mismatch bundle=${payload.head_sha || '(missing)'} github=${expectedSha}`,
    );
    process.exit(1);
  }
} else if (
  expectedSha &&
  payload.head_sha &&
  payload.head_sha !== expectedSha &&
  expectedSha !== 'local'
) {
  console.error(
    `moi-governance-ci-gate: head_sha mismatch bundle=${payload.head_sha} github=${expectedSha}`,
  );
  process.exit(1);
}

const entry = payload.checks?.[checkId];
if (!entry) {
  console.error(`moi-governance-ci-gate: no entry for ${checkId}`);
  process.exit(1);
}

if (entry.status === 'pass') {
  process.stdout.write(`${checkId}: OK (shared governance bundle)\n`);
  process.exit(0);
}
if (entry.status === 'skip') {
  const renderPushSkip =
    checkId === 'moi-ledger-render' &&
    entry.message?.includes('not required on push');
  if (!renderPushSkip) {
    console.error(`${checkId}: unexpected SKIP ${entry.message || ''}`);
    process.exit(1);
  }
  process.stdout.write(`${checkId}: SKIP ${entry.message || ''}\n`);
  process.exit(0);
}

console.error(`${checkId}: FAIL ${entry.message || '(bundle)'}`);
process.exit(1);