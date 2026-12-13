/**
 * Exact-HEAD mandatory CI attestation (read-only GitHub API).
 */
import { execSync } from 'node:child_process';

export const MANDATORY_CHECK_CONTEXTS = [
  'CI gate (all critical jobs)',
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
  const byContext = new Map();
  for (const run of runs) {
    const ctx = run.name;
    const existing = byContext.get(ctx);
    if (!existing || new Date(run.started_at) > new Date(existing.started_at)) {
      byContext.set(ctx, run);
    }
  }

  const checks = MANDATORY_CHECK_CONTEXTS.map((context) => {
    const run = byContext.get(context);
    return {
      context,
      status: run?.status ?? 'missing',
      conclusion: run?.conclusion ?? null,
      details_url: run?.html_url ?? null,
    };
  });

  const mandatory_ci_verified = checks.every((c) => c.conclusion === 'success');
  return {
    schema: 'moi.merge.certification.head.v1',
    head_sha: headSha,
    verification: mandatory_ci_verified ? 'MANDATORY_CI_SUCCESS' : 'MANDATORY_CI_INCOMPLETE',
    mandatory_ci_verified,
    required_contexts: MANDATORY_CHECK_CONTEXTS,
    checks,
  };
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