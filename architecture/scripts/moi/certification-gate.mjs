/**
 * Exact-HEAD and integration mandatory CI attestation (read-only GitHub API).
 */
import { execSync } from 'node:child_process';
import {
  INTEGRATION_CANDIDATE_CHECK_CONTEXT,
  runIntegrationCandidateCertification,
} from './integration-candidate-certify.mjs';

export const MANDATORY_CHECK_CONTEXTS = [
  'CI gate (all critical jobs)',
  'S4A PostgreSQL integration',
];

export const MANDATORY_HEAD_CONTEXTS_MOI_PATH = [
  'CI gate (Master Dashboard certification)',
  'S4A PostgreSQL integration',
];

function ghApi(path) {
  const out = execSync(`gh api ${path}`, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return JSON.parse(out);
}

/**
 * @param {Array<Record<string, unknown>>} runs
 */
function latestByName(runs) {
  const byContext = new Map();
  for (const run of runs) {
    const ctx = run.name;
    const existing = byContext.get(ctx);
    if (!existing || new Date(run.started_at) > new Date(existing.started_at)) {
      byContext.set(ctx, run);
    }
  }
  return byContext;
}

/**
 * @param {Map<string, object>} byContext
 * @param {string[]} contexts
 */
function mapChecks(byContext, contexts) {
  return contexts.map((context) => {
    const run = byContext.get(context);
    return {
      context,
      status: run?.status ?? 'missing',
      conclusion: run?.conclusion ?? null,
      details_url: run?.html_url ?? null,
    };
  });
}

/**
 * @param {Array<Record<string, unknown>>} runs
 */
function hasFailedCompletedCheck(runs) {
  return runs.some(
    (run) => run.status === 'completed' && run.conclusion && run.conclusion !== 'success',
  );
}

/**
 * @param {string} headSha
 * @param {{ fixtureMode?: boolean }} opts
 */
export function buildHeadCertificationAttestation(headSha, opts = {}) {
  if (opts.fixtureMode) {
    return {
      schema: 'moi.merge.certification.head.v1',
      head_sha: headSha,
      verification: 'FIXTURE_SKIP',
      mandatory_ci_verified: false,
      required_contexts: MANDATORY_CHECK_CONTEXTS,
      checks: [],
      note: 'Tabletop fixture — no live exact-HEAD CI claim',
    };
  }

  const repo = process.env.GITHUB_REPOSITORY;
  if (!repo) {
    return {
      schema: 'moi.merge.certification.head.v1',
      head_sha: headSha,
      verification: 'LOCAL_SKIP',
      mandatory_ci_verified: false,
      required_contexts: MANDATORY_CHECK_CONTEXTS,
      checks: [],
      note: 'GITHUB_REPOSITORY unset — certification not queried',
    };
  }

  const data = ghApi(`repos/${repo}/commits/${headSha}/check-runs?per_page=100`);
  const runs = data.check_runs || [];
  const byContext = latestByName(runs);

  const fullChecks = mapChecks(byContext, MANDATORY_CHECK_CONTEXTS);
  const fullSuccess = fullChecks.every((c) => c.conclusion === 'success');

  if (fullSuccess) {
    return {
      schema: 'moi.merge.certification.head.v1',
      head_sha: headSha,
      verification: 'MANDATORY_CI_SUCCESS',
      mandatory_ci_verified: true,
      required_contexts: MANDATORY_CHECK_CONTEXTS,
      checks: fullChecks,
    };
  }

  const moiChecks = mapChecks(byContext, MANDATORY_HEAD_CONTEXTS_MOI_PATH);
  const moiSuccess =
    moiChecks.every((c) => c.conclusion === 'success') && !hasFailedCompletedCheck(runs);

  if (moiSuccess) {
    return {
      schema: 'moi.merge.certification.head.v1',
      head_sha: headSha,
      verification: 'MOI_PATH_FILTERED_CERTIFIED',
      mandatory_ci_verified: false,
      moi_scoped_ci_verified: true,
      required_contexts: MANDATORY_HEAD_CONTEXTS_MOI_PATH,
      checks: moiChecks,
      note:
        'Vehicle/Legal critical gate not emitted (path-filtered PR); moi_scoped_ci_verified only — not full mandatory_ci_verified',
    };
  }

  return {
    schema: 'moi.merge.certification.head.v1',
    head_sha: headSha,
    verification: 'MANDATORY_CI_INCOMPLETE',
    mandatory_ci_verified: false,
    required_contexts: MANDATORY_CHECK_CONTEXTS,
    checks: fullChecks,
    moi_path_checks: moiChecks,
  };
}

/**
 * @param {{
 *   integrationCandidateSha: string;
 *   integrationLedgerSha256?: string | null;
 *   requestId?: string;
 *   fixtureMode?: boolean;
 * }} opts
 */
export function buildIntegrationCandidateCertificationAttestation(opts) {
  if (opts.fixtureMode) {
    return {
      schema: 'moi.merge.certification.integration_candidate.v1',
      integration_candidate_sha: opts.integrationCandidateSha,
      verification: 'FIXTURE_SKIP',
      mandatory_ci_verified: false,
      required_contexts: [INTEGRATION_CANDIDATE_CHECK_CONTEXT],
    };
  }

  return runIntegrationCandidateCertification({
    integrationCandidateSha: opts.integrationCandidateSha,
    integrationLedgerSha256: opts.integrationLedgerSha256 ?? null,
    requestId: opts.requestId ?? null,
    publishRef: process.env.MOI_PUBLISH_INTEGRATION_CERT_REF === '1',
  });
}

/**
 * @param {object} headCert
 */
export function assertMandatoryCiIfRequired(headCert) {
  if (process.env.MOI_REQUIRE_MANDATORY_CI !== '1') return;
  if (!headCert.mandatory_ci_verified) {
    throw new Error(
      `MOI_REQUIRE_MANDATORY_CI=1 but head certification incomplete: ${headCert.verification}`,
    );
  }
}

export { INTEGRATION_CANDIDATE_CHECK_CONTEXT };