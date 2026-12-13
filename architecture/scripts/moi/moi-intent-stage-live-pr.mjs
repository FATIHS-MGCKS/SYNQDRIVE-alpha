#!/usr/bin/env node
/**
 * Trusted main-only staging: build merge intent record from a live open PR (read-only GitHub API).
 * Does not execute candidate PR code — record is written by trusted workflow on main checkout.
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import {
  ADMITTED_LITE_PLAN_SHA,
  INTENTS_RECORDS_DIR,
} from './intent-constants.mjs';
import { validateIntentRecord, writeIntentRecord } from './intent-lib.mjs';

function env(name) {
  const v = process.env[name];
  if (!v) throw new Error(`${name} required`);
  return v;
}

function ghJson(args) {
  const out = execSync(`gh ${args}`, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return JSON.parse(out);
}

function main() {
  const requestId = env('MOI_REQUEST_ID');
  const prNumber = Number.parseInt(env('MOI_LIVE_PR_NUMBER'), 10);
  if (!Number.isInteger(prNumber) || prNumber < 1) {
    throw new Error(`Invalid MOI_LIVE_PR_NUMBER: ${process.env.MOI_LIVE_PR_NUMBER}`);
  }

  const pr = ghJson(
    `pr view ${prNumber} --json number,headRefOid,baseRefOid,state,author`,
  );
  if (pr.state !== 'OPEN') {
    throw new Error(`PR #${prNumber} is not OPEN (${pr.state})`);
  }

  const writer =
    process.env.GITHUB_ACTOR ||
    process.env.MOI_TRUSTED_WRITER_LOGIN ||
    'FATIHS-MGCKS';

  const record = {
    schema: 'moi.merge.intent.v1',
    request_id: requestId,
    admitted_at: new Date().toISOString(),
    admitted_plan_sha: ADMITTED_LITE_PLAN_SHA,
    pr_number: pr.number,
    pr_head_sha: pr.headRefOid,
    base_sha: pr.baseRefOid,
    priority: 50,
    dependency_request_ids: [],
    writer_login: writer,
    shadow_only: true,
  };

  validateIntentRecord(record);
  const outDir = process.env.MOI_INTENTS_RECORDS_DIR || INTENTS_RECORDS_DIR;
  fs.mkdirSync(outDir, { recursive: true });
  writeIntentRecord(record, outDir);

  console.log(
    `moi-intent-stage-live-pr: OK request_id=${requestId} pr=${pr.number} head=${pr.headRefOid} base=${pr.baseRefOid}`,
  );
}

main();