#!/usr/bin/env node
/**
 * MOI merge integration runner (shadow-capable). No privileged merge in shadow mode.
 */
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import {
  ATTESTATIONS_DIR,
  INTENTS_EVENTS_DIR,
  INTENTS_RECORDS_DIR,
} from './intent-constants.mjs';
import {
  appendIntentEvent,
  effectiveIntentStatus,
  isIntegrationIdempotent,
  loadIntentRecord,
  validateIntentRecord,
  writeShadowAttestation,
} from './intent-lib.mjs';
import crypto from 'node:crypto';
import {
  assertPrivilegedMergeAllowed,
  integrationPathLabel,
  resolveOperationalMode,
} from './mode-lib.mjs';

function env(name, def = '') {
  return process.env[name] ?? def;
}

function ghJson(args) {
  const out = execSync(`gh ${args}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  return JSON.parse(out);
}

function main() {
  const shadowMode = env('MOI_SHADOW_MODE', '1') !== '0';
  const requestId = env('MOI_REQUEST_ID');
  const recordsDir = env('MOI_INTENTS_RECORDS_DIR', INTENTS_RECORDS_DIR);
  const eventsDir = env('MOI_INTENTS_EVENTS_DIR', INTENTS_EVENTS_DIR);
  const workflowRunId = env('GITHUB_RUN_ID', 'local');

  if (!requestId) {
    throw new Error('MOI_REQUEST_ID required');
  }
  if (!shadowMode) {
    assertPrivilegedMergeAllowed('merge-integration-run');
  }
  const operational = resolveOperationalMode({ shadowMode });

  const record = loadIntentRecord(requestId, recordsDir);
  validateIntentRecord(record);

  const fixtureMode = env('MOI_FIXTURE_MODE', '0') === '1';
  let liveHead = record.pr_head_sha;
  if (!fixtureMode) {
    const pr = ghJson(`pr view ${record.pr_number} --json number,headRefOid,baseRefOid,state,mergeable`);
    if (pr.state !== 'OPEN') {
      throw new Error(`PR #${record.pr_number} not open`);
    }
    if (pr.headRefOid !== record.pr_head_sha) {
      throw new Error(
        `HEAD freeze violation: intent=${record.pr_head_sha} live=${pr.headRefOid}`,
      );
    }
    liveHead = pr.headRefOid;
  }

  if (isIntegrationIdempotent(record, liveHead, eventsDir)) {
    console.log(`MOI_INTEGRATION=NOOP request_id=${requestId} reason=idempotent`);
    return;
  }

  appendIntentEvent(
    record,
    {
      schema: 'moi.merge.intent.event.v1',
      event_id: crypto.randomUUID(),
      request_id: requestId,
      occurred_at: new Date().toISOString(),
      type: 'INTEGRATION_STARTED',
      meta: { workflow_run_id: workflowRunId, shadow: true },
    },
    eventsDir,
  );

  execSync('node architecture/scripts/moi/moi-ledger-validate.mjs', { stdio: 'inherit' });

  let integrationSha = liveHead;
  if (!fixtureMode) {
    integrationSha = execSync(`git rev-parse ${record.pr_head_sha}^{commit}`, {
      encoding: 'utf8',
    }).trim();
  }

  const attestation = {
    schema: 'moi.merge.attestation.shadow.v1',
    request_id: requestId,
    shadow_mode: operational.shadowMode,
    integration_path: integrationPathLabel(),
    operational_mode: operational.mode,
    privileged_merge_executed: false,
    pr_number: record.pr_number,
    pr_head_sha: record.pr_head_sha,
    base_sha: record.base_sha,
    integration_candidate_sha: integrationSha,
    admitted_at: record.admitted_at,
    admitted_plan_sha: record.admitted_plan_sha,
    workflow_run_id: workflowRunId,
    captured_at: new Date().toISOString(),
  };

  const attestationPath = writeShadowAttestation(requestId, attestation, ATTESTATIONS_DIR);

  appendIntentEvent(
    record,
    {
      schema: 'moi.merge.intent.event.v1',
      event_id: crypto.randomUUID(),
      request_id: requestId,
      occurred_at: new Date().toISOString(),
      type: 'SHADOW_ATTESTED',
      meta: { attestation_path: attestationPath.replace(/^.+\/architecture/, 'architecture') },
    },
    eventsDir,
  );

  const status = effectiveIntentStatus(requestId, eventsDir);
  console.log(
    `MOI_INTEGRATION=SHADOW_ATTESTED request_id=${requestId} head=${record.pr_head_sha} integration_sha=${integrationSha} status=${status.type}`,
  );
}

try {
  main();
} catch (err) {
  console.error(err.message || err);
  process.exit(1);
}