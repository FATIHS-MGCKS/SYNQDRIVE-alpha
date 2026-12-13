/**
 * Build a merge-tree integration candidate (not equal to raw PR HEAD).
 */
import { execSync } from 'node:child_process';
import crypto from 'node:crypto';
import { moiGitEnv } from './git-identity.mjs';

function run(cmd, cwd, { env } = {}) {
  return execSync(cmd, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: env ?? moiGitEnv(),
  }).trim();
}

/**
 * @param {{
 *   prHeadSha: string;
 *   admittedBaseSha: string;
 *   repoRoot?: string;
 *   fixtureMode?: boolean;
 * }} opts
 */
export function buildIntegrationCandidate(opts) {
  const {
    prHeadSha,
    admittedBaseSha,
    repoRoot = process.cwd(),
    fixtureMode = false,
  } = opts;

  if (fixtureMode) {
    return {
      integration_base_sha: admittedBaseSha,
      integration_candidate_sha: prHeadSha,
      merge_tree_sha: null,
      equivalence: {
        pr_head_tree_sha: prHeadSha,
        integration_tree_sha: prHeadSha,
        trees_match: true,
        mode: 'fixture',
      },
      base_freshness: 'FIXTURE',
    };
  }

  try {
    execSync(`git fetch --depth=50 origin ${admittedBaseSha} ${prHeadSha} main`, {
      cwd: repoRoot,
      stdio: 'pipe',
    });
  } catch {
    /* objects may already be present in trusted checkout */
  }
  const mainTip = run('git rev-parse origin/main', repoRoot);
  run(`git cat-file -e ${prHeadSha}^{commit}`, repoRoot);
  run(`git cat-file -e ${admittedBaseSha}^{commit}`, repoRoot);

  try {
    execSync(`git merge-base --is-ancestor ${admittedBaseSha} ${mainTip}`, {
      cwd: repoRoot,
      stdio: 'pipe',
    });
  } catch {
    throw new Error(
      `base freshness failed: admitted base ${admittedBaseSha} is not an ancestor of main ${mainTip}`,
    );
  }

  const integrationBaseSha = mainTip;
  const mergeBase = run(`git merge-base ${integrationBaseSha} ${prHeadSha}`, repoRoot);

  let mergeTreeSha;
  try {
    const out = run(
      `git merge-tree --write-tree --merge-base=${mergeBase} ${integrationBaseSha} ${prHeadSha}`,
      repoRoot,
    );
    mergeTreeSha = out.split(/\s+/)[0].trim();
  } catch (err) {
    throw new Error(`merge-tree failed for integration candidate: ${err.message || err}`);
  }

  if (!/^[0-9a-f]{40}$/i.test(mergeTreeSha)) {
    throw new Error(`invalid merge-tree sha: ${mergeTreeSha}`);
  }

  const integrationCandidateSha = run(
    `git commit-tree ${mergeTreeSha} -p ${integrationBaseSha} -p ${prHeadSha} -m "moi-integration-candidate"`,
    repoRoot,
  );

  const prHeadTreeSha = run(`git rev-parse ${prHeadSha}^{tree}`, repoRoot);
  const treesMatch = prHeadTreeSha === mergeTreeSha;

  return {
    integration_base_sha: integrationBaseSha,
    integration_candidate_sha: integrationCandidateSha,
    merge_tree_sha: mergeTreeSha,
    admitted_base_sha: admittedBaseSha,
    equivalence: {
      pr_head_tree_sha: prHeadTreeSha,
      integration_tree_sha: mergeTreeSha,
      trees_match: treesMatch,
      note: treesMatch
        ? 'PR head tree matches merge result (fast-forward or identical tree)'
        : 'Merge candidate tree differs from PR head — expected when main advanced past admission base',
    },
    base_freshness: integrationBaseSha === admittedBaseSha ? 'UNCHANGED' : 'MAIN_ADVANCED',
  };
}

/** @param {string} requestId */
export function attestationFileName(requestId, kind) {
  return `${kind}.json`;
}

export function stableAttestationId() {
  return crypto.randomUUID();
}