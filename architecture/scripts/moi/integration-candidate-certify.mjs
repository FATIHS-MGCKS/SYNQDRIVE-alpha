/**
 * Mandatory certification for finalized integration candidate commits (exact SHA).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { assertMoiRuntimeAllowed } from './moi-runtime-retired-guard.mjs';

export const INTEGRATION_CANDIDATE_CHECK_CONTEXT =
  'MOI integration candidate certification';

const LEDGER_REL = 'architecture/platform-reorientation/PROGRESS_LEDGER.md';
const SHA40 = /^[0-9a-f]{40}$/i;

function run(cmd, cwd) {
  return execSync(cmd, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function ghApi(path) {
  const out = execSync(`gh api ${path}`, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return JSON.parse(out);
}

/**
 * @param {string} integrationCandidateSha
 */
export function queryIntegrationCandidateCheckRuns(integrationCandidateSha) {
  const repo = process.env.GITHUB_REPOSITORY;
  if (!repo) {
    return {
      verification: 'LOCAL_SKIP',
      mandatory_ci_verified: false,
      checks: [],
      note: 'GITHUB_REPOSITORY unset — no check-run query',
    };
  }
  const data = ghApi(
    `repos/${repo}/commits/${integrationCandidateSha}/check-runs?per_page=100`,
  );
  const runs = data.check_runs || [];
  const match = runs
    .filter((r) => r.name === INTEGRATION_CANDIDATE_CHECK_CONTEXT)
  const latest = match.sort(
    (a, b) => new Date(b.started_at).getTime() - new Date(a.started_at).getTime(),
  )[0];
  if (!latest) {
    return {
      verification: 'NOT_RUN_INTEGRATION_CI',
      mandatory_ci_verified: false,
      checks: [],
      note:
        'No check run named MOI integration candidate certification on integration_candidate_sha',
    };
  }
  const ok = latest.status === 'completed' && latest.conclusion === 'success';
  return {
    verification: ok ? 'INTEGRATION_CHECK_RUN_SUCCESS' : 'INTEGRATION_CHECK_RUN_INCOMPLETE',
    mandatory_ci_verified: ok,
    checks: [
      {
        context: INTEGRATION_CANDIDATE_CHECK_CONTEXT,
        status: latest.status,
        conclusion: latest.conclusion,
        details_url: latest.html_url,
      },
    ],
  };
}

/**
 * @param {string} sha
 * @param {string} repoRoot
 */
export function assertCommitReachable(sha, repoRoot = process.cwd()) {
  if (!SHA40.test(sha)) {
    throw new Error(`Invalid integration_candidate_sha: ${sha}`);
  }
  const typ = run(`git cat-file -t ${sha}`, repoRoot);
  if (typ !== 'commit') {
    throw new Error(`Object is not a commit: ${sha} (${typ})`);
  }
}

/**
 * @param {string} integrationCandidateSha
 * @param {string} repoRoot
 */
/**
 * @param {string} integrationCandidateSha
 * @param {string} repoRoot
 */
export function runStaticValidatorsAtCommit(integrationCandidateSha, repoRoot = process.cwd()) {
  const worktreeRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'moi-int-cert-'));
  try {
    execSync(`git worktree add --detach "${worktreeRoot}" ${integrationCandidateSha}`, {
      cwd: repoRoot,
      stdio: 'pipe',
    });
    execSync('node architecture/scripts/moi/moi-ledger-validate.mjs', {
      cwd: worktreeRoot,
      stdio: 'pipe',
    });
    execSync('node architecture/scripts/moi/moi-security-validate.mjs', {
      cwd: worktreeRoot,
      stdio: 'pipe',
    });
    return worktreeRoot;
  } catch (e) {
    try {
      execSync(`git worktree remove --force "${worktreeRoot}"`, { cwd: repoRoot, stdio: 'pipe' });
    } catch {
      /* ignore */
    }
    throw e;
  }
}

export function hashLedgerAtCommit(integrationCandidateSha, repoRoot = process.cwd()) {
  const worktreeRoot = runStaticValidatorsAtCommit(integrationCandidateSha, repoRoot);
  try {
    const ledgerPath = path.join(worktreeRoot, LEDGER_REL);
    return crypto.createHash('sha256').update(fs.readFileSync(ledgerPath)).digest('hex');
  } finally {
    try {
      execSync(`git worktree remove --force "${worktreeRoot}"`, { cwd: repoRoot, stdio: 'pipe' });
    } catch {
      /* ignore */
    }
  }
}

/**
 * @param {{
 *   integrationCandidateSha: string;
 *   integrationLedgerSha256?: string | null;
 *   requestId?: string;
 *   repoRoot?: string;
 *   publishRef?: boolean;
 * }} opts
 */
export function runIntegrationCandidateCertification(opts) {
  const repoRoot = opts.repoRoot ?? process.cwd();
  const { integrationCandidateSha, integrationLedgerSha256, requestId } = opts;

  assertCommitReachable(integrationCandidateSha, repoRoot);
  const ledgerSha256 = hashLedgerAtCommit(integrationCandidateSha, repoRoot);

  if (integrationLedgerSha256 && integrationLedgerSha256 !== ledgerSha256) {
    throw new Error(
      `integration_ledger_sha256 mismatch: attested=${integrationLedgerSha256} actual=${ledgerSha256}`,
    );
  }

  const ci = queryIntegrationCandidateCheckRuns(integrationCandidateSha);

  let certRef = null;
  if (opts.publishRef && requestId && process.env.GITHUB_TOKEN) {
    const ref = `refs/moi/integration-cert/${requestId}`;
    execSync(`git push origin ${integrationCandidateSha}:${ref}`, {
      cwd: repoRoot,
      stdio: 'pipe',
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
    });
    certRef = ref;
  }

  const attestation = {
    schema: 'moi.merge.certification.integration_candidate.v1',
    request_id: requestId ?? null,
    integration_candidate_sha: integrationCandidateSha,
    integration_ledger_sha256: ledgerSha256,
    cert_ref: certRef,
    integration_static_verified: true,
    verification: ci.verification,
    mandatory_ci_verified: ci.mandatory_ci_verified,
    required_contexts: [INTEGRATION_CANDIDATE_CHECK_CONTEXT],
    checks: ci.checks,
    note: ci.note ?? null,
    certified_at: new Date().toISOString(),
  };

  return attestation;
}

/**
 * @param {object} cert
 */
export function assertIntegrationCandidateCertified(cert) {
  if (process.env.MOI_BLOCK_UNCERTIFIED_CANDIDATE === '0') return;
  if (cert?.verification === 'FIXTURE_SKIP') return;
  if (!cert?.integration_static_verified) {
    throw new Error(
      `Uncertified integration candidate (static): ${cert?.verification ?? 'UNKNOWN'}`,
    );
  }
  if (
    process.env.MOI_REQUIRE_INTEGRATION_CANDIDATE_CI === '1' &&
    !cert?.mandatory_ci_verified
  ) {
    throw new Error(
      `MOI_REQUIRE_INTEGRATION_CANDIDATE_CI=1 but integration CI incomplete: ${cert?.verification}`,
    );
  }
}

function main() {
  assertMoiRuntimeAllowed('integration-candidate-certify');
  const sha = process.env.MOI_INTEGRATION_CANDIDATE_SHA;
  if (!sha) throw new Error('MOI_INTEGRATION_CANDIDATE_SHA required');
  const attestation = runIntegrationCandidateCertification({
    integrationCandidateSha: sha,
    integrationLedgerSha256: process.env.MOI_INTEGRATION_LEDGER_SHA256 || null,
    requestId: process.env.MOI_REQUEST_ID || null,
    publishRef: process.env.MOI_PUBLISH_INTEGRATION_CERT_REF === '1',
  });
  console.log(
    `MOI_INTEGRATION_CANDIDATE_CERT=${attestation.verification} sha=${sha} ledger=${attestation.integration_ledger_sha256}`,
  );
}

if (process.argv[1]?.endsWith('integration-candidate-certify.mjs')) {
  main();
}