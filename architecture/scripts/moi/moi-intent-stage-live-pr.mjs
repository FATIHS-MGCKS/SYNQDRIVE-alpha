#!/usr/bin/env node
/**
 * Trusted main-only staging: build merge intent record from a live open PR (read-only GitHub API).
 * Does not execute candidate PR code — record is written by trusted workflow on main checkout.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ADMITTED_LITE_PLAN_SHA,
  INTENTS_RECORDS_DIR,
} from './intent-constants.mjs';
import { assertValidRequestId, validateIntentRecord, writeIntentRecord } from './intent-lib.mjs';
import { ghCliJson } from './moi-gh-readonly.mjs';
import { parseLivePrNumber } from './moi-intent-input.mjs';

/**
 * @param {{ requestId: string; prNumber: number; recordsDir?: string }} opts
 */
export function stageLivePrIntent(opts) {
  const { requestId, prNumber, recordsDir = INTENTS_RECORDS_DIR } = opts;
  assertValidRequestId(requestId);

  const pr = ghCliJson([
    'pr',
    'view',
    String(prNumber),
    '--json',
    'number,headRefOid,baseRefOid,state,author',
  ]);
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
  fs.mkdirSync(recordsDir, { recursive: true });
  writeIntentRecord(record, recordsDir);

  return {
    pr_number: pr.number,
    pr_head_sha: pr.headRefOid,
    base_sha: pr.baseRefOid,
  };
}

function main() {
  const requestId = process.env.MOI_REQUEST_ID;
  if (!requestId) throw new Error('MOI_REQUEST_ID required');
  const prNumber = parseLivePrNumber(process.env.MOI_LIVE_PR_NUMBER);
  if (prNumber === null) {
    throw new Error('MOI_LIVE_PR_NUMBER required for live PR staging');
  }
  const out = stageLivePrIntent({ requestId, prNumber });
  console.log(
    `moi-intent-stage-live-pr: OK request_id=${requestId} pr=${out.pr_number} head=${out.pr_head_sha} base=${out.base_sha}`,
  );
}

const __self = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === __self) {
  main();
}