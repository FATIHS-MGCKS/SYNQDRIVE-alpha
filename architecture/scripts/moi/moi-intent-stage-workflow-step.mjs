#!/usr/bin/env node
/**
 * Trusted workflow_dispatch staging — validates inputs before any filesystem write.
 * Replaces shell interpolation of workflow_dispatch inputs (regression: missing GH_TOKEN on live PR path).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  INTENTS_FIXTURES_DIR,
  INTENTS_RECORDS_DIR,
} from './intent-constants.mjs';
import { assertValidRequestId, loadIntentRecord, writeIntentRecord } from './intent-lib.mjs';
import { parseFixtureMode, parseLivePrNumber } from './moi-intent-input.mjs';
import { stageLivePrIntent } from './moi-intent-stage-live-pr.mjs';
import { assertMoiRuntimeAllowed } from './moi-runtime-retired-guard.mjs';

const FIXTURE_PATH = path.join(INTENTS_FIXTURES_DIR, 'lite02-shadow-tabletop.json');

function stageFromFixture(requestId, recordsDir) {
  assertValidRequestId(requestId);
  const template = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8'));
  template.request_id = requestId;
  writeIntentRecord(template, recordsDir);
  console.log(`moi-intent-stage-workflow-step: FIXTURE request_id=${requestId}`);
}

function stageFromExisting(requestId, recordsDir) {
  assertValidRequestId(requestId);
  loadIntentRecord(requestId, recordsDir);
  console.log(`moi-intent-stage-workflow-step: EXISTING request_id=${requestId}`);
}

export function runIntentStageWorkflowStep(env = process.env) {
  const requestId = env.MOI_REQUEST_ID;
  const recordsDir = env.MOI_INTENTS_RECORDS_DIR || INTENTS_RECORDS_DIR;
  assertValidRequestId(requestId);

  const fixtureMode = parseFixtureMode(env.MOI_FIXTURE_MODE);
  const prNumber = parseLivePrNumber(env.MOI_LIVE_PR_NUMBER);

  fs.mkdirSync(recordsDir, { recursive: true });

  if (fixtureMode) {
    stageFromFixture(requestId, recordsDir);
    return { mode: 'fixture' };
  }
  if (prNumber !== null) {
    const out = stageLivePrIntent({ requestId, prNumber, recordsDir });
    console.log(
      `moi-intent-stage-workflow-step: LIVE_PR request_id=${requestId} pr=${out.pr_number}`,
    );
    return { mode: 'live_pr', ...out };
  }
  stageFromExisting(requestId, recordsDir);
  return { mode: 'existing' };
}

function main() {
  assertMoiRuntimeAllowed('moi-intent-stage-workflow-step');
  runIntentStageWorkflowStep();
}

const modulePath = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === modulePath) {
  main();
}