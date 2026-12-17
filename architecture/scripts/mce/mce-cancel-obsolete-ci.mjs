#!/usr/bin/env node
/**
 * MCE V1.3 — cancel queued/in_progress Actions runs for an obsolete HEAD on an owned PR only.
 */
import { classifyMergeability } from './mce-mergeability.mjs';

const API = 'https://api.github.com';

/**
 * @param {object} opts
 * @param {string} opts.owner
 * @param {string} opts.repo
 * @param {string} opts.token
 * @param {number} opts.pullNumber
 * @param {string} opts.obsoleteHeadSha 40-char
 * @param {string} [opts.expectedBranch] branch name guard
 * @param {string} [opts.currentHeadSha] if set, must not equal obsolete (concurrent change guard)
 */
export async function cancelObsoleteCiRuns(opts) {
  if (process.env.MCE_CI_CANCEL_AUTHORIZED !== '1') {
    return { status: 'REJECTED', reason: 'MCE_CI_CANCEL_AUTHORIZED_not_set', cancelled: [] };
  }
  const token = opts.token || process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (!token) {
    return { status: 'REJECTED', reason: 'missing_github_token', cancelled: [] };
  }
  if (!opts.obsoleteHeadSha || !/^[0-9a-f]{40}$/i.test(opts.obsoleteHeadSha)) {
    return { status: 'REJECTED', reason: 'invalid_obsolete_head', cancelled: [] };
  }
  if (opts.currentHeadSha && opts.currentHeadSha === opts.obsoleteHeadSha) {
    return { status: 'REJECTED', reason: 'obsolete_equals_current_head', cancelled: [] };
  }

  const pr = await githubGet(
    `${API}/repos/${opts.owner}/${opts.repo}/pulls/${opts.pullNumber}`,
    token,
  );
  if (!pr.head?.sha) {
    return { status: 'REJECTED', reason: 'pr_head_missing', cancelled: [] };
  }
  if (opts.expectedBranch && pr.head.ref !== opts.expectedBranch) {
    return { status: 'REJECTED', reason: 'foreign_or_unexpected_branch', cancelled: [] };
  }
  if (!opts.allowHeadDrift && pr.head.sha !== opts.obsoleteHeadSha) {
    return {
      status: 'REJECTED',
      reason: 'pr_head_not_obsolete_sha',
      pr_head: pr.head.sha,
      cancelled: [],
    };
  }
  if (opts.allowHeadDrift && pr.head.sha === opts.obsoleteHeadSha) {
    return {
      status: 'REJECTED',
      reason: 'head_still_obsolete_no_cancel',
      cancelled: [],
    };
  }

  const runs = await githubGet(
    `${API}/repos/${opts.owner}/${opts.repo}/actions/runs?head_sha=${opts.obsoleteHeadSha}&per_page=30`,
    token,
  );
  const eligible = (runs.workflow_runs || []).filter(
    (r) => r.status === 'queued' || r.status === 'in_progress',
  );

  const cancelled = [];
  for (const run of eligible) {
    if (run.event === 'push' && run.head_branch === 'main') {
      continue;
    }
    const branch = run.head_branch || '';
    if (branch === 'main' || branch.startsWith('dependabot/')) {
      continue;
    }
    if (opts.expectedBranch && branch && branch !== opts.expectedBranch) {
      continue;
    }
    try {
      await githubPost(
        `${API}/repos/${opts.owner}/${opts.repo}/actions/runs/${run.id}/cancel`,
        token,
      );
      cancelled.push({
        run_id: run.id,
        name: run.name,
        status: 'CANCELLED_OBSOLETE',
        head_sha: run.head_sha,
      });
    } catch (err) {
      cancelled.push({
        run_id: run.id,
        name: run.name,
        status: 'CANCEL_FAILED',
        error: String(err.message || err),
      });
    }
  }

  return {
    status: cancelled.some((c) => c.status === 'CANCELLED_OBSOLETE') ? 'OK' : 'NOOP',
    reason: 'obsolete_head_cleanup',
    cancelled,
  };
}

async function githubGet(url, token) {
  const res = await fetch(url, {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });
  if (!res.ok) {
    throw new Error(`GitHub GET ${res.status}`);
  }
  return res.json();
}

async function githubPost(url, token) {
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });
  if (!res.ok) {
    throw new Error(`GitHub POST ${res.status}`);
  }
  return res.json();
}

/**
 * Coordinator hook: mergeability during CI poll + optional cancel when cert-invalidating recovery planned.
 */
export async function coordinatorCiMonitor(input) {
  const classification = classifyMergeability({
    repoRoot: input.repoRoot,
    headSha: input.headSha,
    baseSha: input.baseSha || 'origin/main',
    githubMergeable: input.githubMergeable,
    githubMergeableState: input.githubMergeableState,
    mainAdvanced: input.mainAdvanced,
  });

  let cancelResult = null;
  if (
    input.cancelObsoleteCi === true &&
    input.obsoleteHeadSha &&
    input.pullNumber &&
    input.obsoleteHeadSha !== input.headSha
  ) {
    cancelResult = await cancelObsoleteCiRuns({
      owner: input.owner || 'FATIHS-MGCKS',
      repo: input.repo || 'SYNQDRIVE-alpha',
      token: input.token,
      pullNumber: input.pullNumber,
      obsoleteHeadSha: input.obsoleteHeadSha,
      expectedBranch: input.expectedBranch,
      currentHeadSha: input.headSha,
      allowHeadDrift: true,
    });
  }

  return { classification, cancel_result: cancelResult };
}

const isCli = process.argv[1]?.includes('mce-cancel-obsolete-ci.mjs');
if (isCli) {
  const pull = Number(process.env.MCE_PR_NUMBER || '0');
  const obsolete = process.env.MCE_OBSOLETE_HEAD_SHA || '';
  cancelObsoleteCiRuns({
    owner: process.env.GITHUB_REPOSITORY_OWNER || 'FATIHS-MGCKS',
    repo: (process.env.GITHUB_REPOSITORY || 'FATIHS-MGCKS/SYNQDRIVE-alpha').split('/')[1],
    token: process.env.GITHUB_TOKEN,
    pullNumber: pull,
    obsoleteHeadSha: obsolete,
    expectedBranch: process.env.MCE_EXPECTED_BRANCH,
  }).then((r) => {
    console.log(JSON.stringify(r));
    process.exit(r.status === 'REJECTED' ? 1 : 0);
  });
}