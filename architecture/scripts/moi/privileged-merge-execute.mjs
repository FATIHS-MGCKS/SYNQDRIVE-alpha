/**
 * Privileged merge execution path (LITE-04). Disabled by default — fail closed.
 */
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import { appendIntentEvent, loadIntentRecord } from './intent-lib.mjs';
import { githubInstallationFetch } from './github-app-lib.mjs';
import { assertPrivilegedMergeAllowed, resolveOperationalMode } from './mode-lib.mjs';
import { assertMoiRuntimeAllowed } from './moi-runtime-retired-guard.mjs';

const ENV_PRIVILEGED_EXEC = 'MOI_PRIVILEGED_MERGE_EXECUTION';
const ENV_NORMAL_ACTIVATION = 'MOI_NORMAL_MODE_ACTIVATION';

/**
 * @param {object} params
 */
export function verifyMergeEquivalence(params) {
  const { prHeadSha, integrationCandidateSha, mergeTreeSha, repoRoot = process.cwd() } =
    params;
  const prTree = execSync(`git rev-parse ${prHeadSha}^{tree}`, {
    cwd: repoRoot,
    encoding: 'utf8',
  }).trim();
  const candTree = execSync(`git rev-parse ${integrationCandidateSha}^{tree}`, {
    cwd: repoRoot,
    encoding: 'utf8',
  }).trim();
  const preLedgerTreeSha =
    params.preLedgerMergeTreeSha ??
    (mergeTreeSha != null ? mergeTreeSha : null);
  const ledgerIncorporated =
    preLedgerTreeSha != null && preLedgerTreeSha !== candTree;
  const mergeTreeMatchesCertified =
    !ledgerIncorporated && preLedgerTreeSha != null && preLedgerTreeSha === candTree;
  return {
    pr_head_tree_sha: prTree,
    integration_commit_tree_sha: candTree,
    merge_tree_sha: mergeTreeSha,
    pre_ledger_merge_tree_sha: preLedgerTreeSha,
    ledger_incorporated: ledgerIncorporated,
    merge_tree_matches_certified: mergeTreeMatchesCertified,
    note: ledgerIncorporated
      ? 'Certified integration candidate includes finalized ledger tail (CORRECTION-007)'
      : 'Privileged merge must not proceed unless certified integration tree matches merge-tree attestation',
  };
}

/**
 * @param {{
 *   requestId: string;
 *   integrationCandidateSha: string;
 *   mergeTreeSha?: string | null;
 *   equivalence: object;
 *   recordsDir?: string;
 *   eventsDir?: string;
 *   installationToken?: string;
 * }} opts
 */
import { assertMoiRuntimeAllowed } from './moi-runtime-retired-guard.mjs';

export async function executePrivilegedMergeIfAuthorized(opts) {
  assertMoiRuntimeAllowed('privileged-merge-execute');
  const {
    requestId,
    integrationCandidateSha,
    mergeTreeSha,
    equivalence,
    recordsDir,
    eventsDir,
    installationToken,
  } = opts;

  const privilegedExec = process.env[ENV_PRIVILEGED_EXEC] === '1';
  const normalActivation = process.env[ENV_NORMAL_ACTIVATION] === '1';

  if (!privilegedExec || !normalActivation) {
    return {
      executed: false,
      reason: 'privileged_merge_disabled',
      privileged_exec: privilegedExec,
      normal_activation: normalActivation,
      merge_response: null,
    };
  }

  resolveOperationalMode({ shadowMode: false });
  assertPrivilegedMergeAllowed('privileged-merge-execute');

  if (!installationToken) {
    throw new Error('installation token required for privileged merge');
  }

  const record = loadIntentRecord(requestId, recordsDir);
  if (record.shadow_only !== false) {
    throw new Error('intent still shadow_only — privileged merge refused');
  }

  if (!equivalence?.merge_tree_matches_certified && !equivalence?.ledger_incorporated) {
    throw new Error('integration equivalence not certified — merge refused');
  }

  const repo = process.env.GITHUB_REPOSITORY;
  if (!repo) {
    throw new Error('GITHUB_REPOSITORY required');
  }
  const [owner, name] = repo.split('/');

  const mergeResponse = await githubInstallationFetch(
    installationToken,
    `/repos/${owner}/${name}/pulls/${record.pr_number}/merge`,
    {
      method: 'PUT',
      body: JSON.stringify({
        commit_title: `MOI merge PR #${record.pr_number}`,
        commit_message: `request_id=${requestId} integration_sha=${integrationCandidateSha}`,
        sha: record.pr_head_sha,
        merge_method: 'merge',
      }),
    },
  );

  if (!mergeResponse?.sha) {
    throw new Error('merge API response missing merge commit sha');
  }

  const mergedTree = execSync(`git rev-parse ${mergeResponse.sha}^{tree}`, {
    encoding: 'utf8',
  }).trim();
  const expectedTree =
    mergeTreeSha ||
    execSync(`git rev-parse ${integrationCandidateSha}^{tree}`, { encoding: 'utf8' }).trim();

  if (mergedTree !== expectedTree) {
    throw new Error(
      `merged tree mismatch: api_tree=${mergedTree} expected=${expectedTree} — reconcile required`,
    );
  }

  appendIntentEvent(
    record,
    {
      schema: 'moi.merge.intent.event.v1',
      event_id: crypto.randomUUID(),
      request_id: requestId,
      occurred_at: new Date().toISOString(),
      type: 'MERGED',
      meta: {
        integration_candidate_sha: integrationCandidateSha,
        merge_commit_sha: mergeResponse.sha,
        privileged: true,
      },
    },
    eventsDir,
  );

  return {
    executed: true,
    reason: 'merged',
    pr_number: record.pr_number,
    merge_response: { sha: mergeResponse.sha, merged: mergeResponse.merged },
  };
}