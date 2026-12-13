#!/usr/bin/env node
/**
 * MOI merge integration runner (shadow-capable). Privileged merge disabled unless Owner activation env set.
 */
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import crypto from 'node:crypto';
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
} from './intent-lib.mjs';
import {
  assertPrivilegedMergeAllowed,
  integrationPathLabel,
  resolveOperationalMode,
} from './mode-lib.mjs';
import { buildIntegrationCandidate } from './integration-candidate.mjs';
import {
  buildPrHeadAttestation,
  writeDualAttestationArtifacts,
} from './dual-attestation.mjs';
import { executePrivilegedMergeIfAuthorized } from './privileged-merge-execute.mjs';
import {
  createAppJwt,
  createInstallationAccessToken,
} from './github-app-lib.mjs';

function env(name, def = '') {
  return process.env[name] ?? def;
}

function ghJson(args) {
  const out = execSync(`gh ${args}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  return JSON.parse(out);
}

async function maybeAcquireInstallationToken(shadowMode) {
  const appId = env('MOI_APP_ID');
  const installationId = env('MOI_INSTALLATION_ID');
  const pem = env('MOI_APP_PRIVATE_KEY');
  if (!pem || !appId || !installationId) {
    return null;
  }
  if (shadowMode) {
    return null;
  }
  const jwt = createAppJwt({ appId, privateKeyPem: pem });
  const { token } = await createInstallationAccessToken(jwt, installationId);
  return token;
}

async function main() {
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
  let prMeta = null;

  if (!fixtureMode) {
    const pr = ghJson(
      `pr view ${record.pr_number} --json number,headRefOid,baseRefOid,state,mergeable`,
    );
    prMeta = pr;
    if (pr.state !== 'OPEN') {
      throw new Error(`PR #${record.pr_number} not open`);
    }
    if (pr.headRefOid !== record.pr_head_sha) {
      throw new Error(
        `HEAD freeze violation: intent=${record.pr_head_sha} live=${pr.headRefOid}`,
      );
    }
    if (pr.baseRefOid !== record.base_sha) {
      throw new Error(
        `Base SHA mismatch: intent=${record.base_sha} live_pr_base=${pr.baseRefOid}`,
      );
    }
    liveHead = pr.headRefOid;
    execSync(`gh pr checkout ${record.pr_number} --detach`, { stdio: 'inherit' });
    execSync('git fetch origin main:refs/remotes/origin/main', { stdio: 'inherit' });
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
      meta: { workflow_run_id: workflowRunId, shadow: operational.shadowMode },
    },
    eventsDir,
  );

  execSync('node architecture/scripts/moi/moi-ledger-validate.mjs', { stdio: 'inherit' });

  const candidate = buildIntegrationCandidate({
    prHeadSha: record.pr_head_sha,
    admittedBaseSha: record.base_sha,
    fixtureMode,
  });

  const prHeadAttestation = buildPrHeadAttestation({
    prNumber: record.pr_number,
    prHeadSha: record.pr_head_sha,
    baseSha: record.base_sha,
    liveBaseSha: prMeta?.baseRefOid ?? null,
    mergeable: prMeta?.mergeable ?? null,
  });

  const integrationCandidateAttestation = {
    schema: 'moi.merge.attestation.integration_candidate.v1',
    request_id: requestId,
    integration_base_sha: candidate.integration_base_sha,
    integration_candidate_sha: candidate.integration_candidate_sha,
    merge_tree_sha: candidate.merge_tree_sha,
    admitted_base_sha: candidate.admitted_base_sha,
    base_freshness: candidate.base_freshness,
    captured_at: new Date().toISOString(),
    workflow_run_id: workflowRunId,
  };

  const shadowSummary = {
    schema: 'moi.merge.attestation.shadow.v1',
    request_id: requestId,
    shadow_mode: operational.shadowMode,
    integration_path: integrationPathLabel(),
    operational_mode: operational.mode,
    privileged_merge_executed: false,
    pr_number: record.pr_number,
    pr_head_sha: record.pr_head_sha,
    base_sha: record.base_sha,
    integration_candidate_sha: candidate.integration_candidate_sha,
    admitted_at: record.admitted_at,
    admitted_plan_sha: record.admitted_plan_sha,
    workflow_run_id: workflowRunId,
    captured_at: new Date().toISOString(),
  };

  writeDualAttestationArtifacts(requestId, ATTESTATIONS_DIR, {
    prHead: prHeadAttestation,
    integrationCandidate: integrationCandidateAttestation,
    equivalence: {
      schema: 'moi.merge.attestation.equivalence.v1',
      request_id: requestId,
      ...candidate.equivalence,
      integration_candidate_sha: candidate.integration_candidate_sha,
      captured_at: new Date().toISOString(),
    },
    shadowSummary,
  });

  const installationToken = await maybeAcquireInstallationToken(operational.shadowMode);
  const mergeResult = await executePrivilegedMergeIfAuthorized({
    requestId,
    integrationCandidateSha: candidate.integration_candidate_sha,
    recordsDir,
    eventsDir,
    installationToken: installationToken ?? undefined,
  });

  if (mergeResult.executed) {
    shadowSummary.privileged_merge_executed = true;
  }

  appendIntentEvent(
    record,
    {
      schema: 'moi.merge.intent.event.v1',
      event_id: crypto.randomUUID(),
      request_id: requestId,
      occurred_at: new Date().toISOString(),
      type: 'SHADOW_ATTESTED',
      meta: {
        privileged_merge: mergeResult,
        integration_candidate_sha: candidate.integration_candidate_sha,
      },
    },
    eventsDir,
  );

  const status = effectiveIntentStatus(requestId, eventsDir);
  console.log(
    `MOI_INTEGRATION=SHADOW_ATTESTED request_id=${requestId} head=${record.pr_head_sha} integration_sha=${candidate.integration_candidate_sha} privileged=${mergeResult.executed ? 'yes' : 'no'} status=${status.type}`,
  );
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});