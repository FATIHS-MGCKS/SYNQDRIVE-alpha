/**
 * Privileged merge execution path (LITE-04). Disabled by default — fail closed.
 */
import crypto from 'node:crypto';
import { appendIntentEvent, loadIntentRecord } from './intent-lib.mjs';
import { githubInstallationFetch } from './github-app-lib.mjs';
import { assertPrivilegedMergeAllowed, resolveOperationalMode } from './mode-lib.mjs';

const ENV_PRIVILEGED_EXEC = 'MOI_PRIVILEGED_MERGE_EXECUTION';
const ENV_NORMAL_ACTIVATION = 'MOI_NORMAL_MODE_ACTIVATION';

/**
 * @param {{
 *   requestId: string;
 *   integrationCandidateSha: string;
 *   recordsDir?: string;
 *   eventsDir?: string;
 *   installationToken?: string;
 * }} opts
 */
export async function executePrivilegedMergeIfAuthorized(opts) {
  const {
    requestId,
    integrationCandidateSha,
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

  const repo = process.env.GITHUB_REPOSITORY;
  if (!repo) {
    throw new Error('GITHUB_REPOSITORY required');
  }
  const [owner, name] = repo.split('/');

  await githubInstallationFetch(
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
        privileged: true,
      },
    },
    eventsDir,
  );

  return { executed: true, reason: 'merged', pr_number: record.pr_number };
}