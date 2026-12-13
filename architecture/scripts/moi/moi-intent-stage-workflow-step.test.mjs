import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import crypto from 'node:crypto';
import { GH_TOKEN_ACTIONS_HINT } from './moi-gh-readonly.mjs';
import { parseLivePrNumber } from './moi-intent-input.mjs';
import { runIntentStageWorkflowStep } from './moi-intent-stage-workflow-step.mjs';
import { writeIntentRecord } from './intent-lib.mjs';
import { ADMITTED_LITE_PLAN_SHA } from './intent-constants.mjs';

test('parseLivePrNumber rejects non-numeric and out-of-range PR numbers', () => {
  assert.equal(parseLivePrNumber(''), null);
  assert.throws(() => parseLivePrNumber('0'), /Invalid MOI_LIVE_PR_NUMBER/);
  assert.throws(() => parseLivePrNumber('1; rm -rf /'), /Invalid MOI_LIVE_PR_NUMBER/);
  assert.equal(parseLivePrNumber('2664'), 2664);
});

test('live PR staging fails closed without GH_TOKEN (hosted workflow regression)', () => {
  const requestId = crypto.randomUUID();
  const env = {
    MOI_REQUEST_ID: requestId,
    MOI_FIXTURE_MODE: '0',
    MOI_LIVE_PR_NUMBER: '2664',
    MOI_INTENTS_RECORDS_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'moi-stage-')),
  };
  const saved = process.env.GH_TOKEN;
  delete process.env.GH_TOKEN;
  try {
    assert.throws(() => runIntentStageWorkflowStep(env), (err) => {
      assert.ok(err.message.includes('GH_TOKEN required'));
      assert.ok(err.message.includes(GH_TOKEN_ACTIONS_HINT));
      return true;
    });
  } finally {
    if (saved !== undefined) process.env.GH_TOKEN = saved;
  }
});

test('invalid request_id rejected before staging writes', () => {
  const recordsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'moi-stage-rec-'));
  const env = {
    MOI_REQUEST_ID: 'not-a-uuid',
    MOI_FIXTURE_MODE: '1',
    MOI_INTENTS_RECORDS_DIR: recordsDir,
  };
  assert.throws(
    () => runIntentStageWorkflowStep(env),
    /Invalid request_id/,
  );
  assert.equal(fs.readdirSync(recordsDir).length, 0);
});

test('fixture mode stages record without GH_TOKEN', () => {
  const recordsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'moi-stage-fix-'));
  const requestId = crypto.randomUUID();
  const saved = process.env.GH_TOKEN;
  delete process.env.GH_TOKEN;
  try {
    const out = runIntentStageWorkflowStep({
      MOI_REQUEST_ID: requestId,
      MOI_FIXTURE_MODE: '1',
      MOI_INTENTS_RECORDS_DIR: recordsDir,
    });
    assert.equal(out.mode, 'fixture');
    assert.ok(fs.existsSync(path.join(recordsDir, `${requestId}.json`)));
  } finally {
    if (saved !== undefined) process.env.GH_TOKEN = saved;
  }
});

test('existing record mode loads without GH_TOKEN', () => {
  const recordsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'moi-stage-ex-'));
  const requestId = crypto.randomUUID();
  writeIntentRecord(
    {
      schema: 'moi.merge.intent.v1',
      request_id: requestId,
      admitted_at: '2026-12-13T10:00:00Z',
      admitted_plan_sha: ADMITTED_LITE_PLAN_SHA,
      pr_number: 1,
      pr_head_sha: 'a'.repeat(40),
      base_sha: 'b'.repeat(40),
      priority: 50,
      dependency_request_ids: [],
      writer_login: 'FATIHS-MGCKS',
      shadow_only: true,
    },
    recordsDir,
  );
  const saved = process.env.GH_TOKEN;
  delete process.env.GH_TOKEN;
  try {
    const out = runIntentStageWorkflowStep({
      MOI_REQUEST_ID: requestId,
      MOI_FIXTURE_MODE: '0',
      MOI_INTENTS_RECORDS_DIR: recordsDir,
    });
    assert.equal(out.mode, 'existing');
  } finally {
    if (saved !== undefined) process.env.GH_TOKEN = saved;
  }
});