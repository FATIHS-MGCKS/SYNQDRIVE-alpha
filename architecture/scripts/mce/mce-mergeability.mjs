#!/usr/bin/env node
/**
 * MCE V1.3 — mergeability classification (non-mutating). Fail-closed UNKNOWN.
 */
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

/** @typedef {'MERGEABLE'|'VERIFIED_CONFLICT'|'UNKNOWN'|'UNRELATED_MAIN_ADVANCEMENT'} MergeabilityState */

/**
 * @param {string} repoRoot
 * @param {string} oursRef commit or ref
 * @param {string} theirsRef typically origin/main
 */
export function mergeTreeConflicts(repoRoot, oursRef, theirsRef) {
  const mb = execSync(`git merge-base ${oursRef} ${theirsRef}`, {
    cwd: repoRoot,
    encoding: 'utf8',
  }).trim();
  const raw = execSync(`git merge-tree ${mb} ${oursRef} ${theirsRef}`, {
    cwd: repoRoot,
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
  });
  const conflictingPaths = new Set();
  for (const line of raw.split('\n')) {
    if (line.startsWith('CONFLICT')) {
      const m = line.match(/CONFLICT \([^)]+\): (.+)$/);
      if (m?.[1]) {
        conflictingPaths.add(m[1].trim());
      }
    }
  }
  return {
    mergeBase: mb,
    hasConflict: conflictingPaths.size > 0 || /<<<<<<<|changed in both/.test(raw),
    conflictingPaths: [...conflictingPaths],
    rawLength: raw.length,
  };
}

/**
 * @param {object} input
 * @param {string} [input.repoRoot]
 * @param {string} input.headSha
 * @param {string} [input.baseSha] main tip
 * @param {boolean|null} [input.githubMergeable]
 * @param {string|null} [input.githubMergeableState]
 * @param {boolean} [input.mainAdvanced] main moved since branch diverged but tree may still merge
 */
export function classifyMergeability(input) {
  const repoRoot = input.repoRoot || REPO_ROOT;
  const head = input.headSha;
  const main = input.baseSha || 'origin/main';

  if (!head || !/^[0-9a-f]{40}$/i.test(head)) {
    return stateResult('UNKNOWN', 'invalid_head_sha');
  }

  let tree;
  try {
    execSync(`git cat-file -e ${head}^{commit}`, { cwd: repoRoot, stdio: 'ignore' });
    if (input.skipFetch !== true) {
      execSync('git fetch origin main -q', { cwd: repoRoot, stdio: 'ignore' });
    }
    tree = mergeTreeConflicts(repoRoot, head, main);
  } catch (err) {
    return stateResult('UNKNOWN', `merge_tree_failed:${err.message || err}`);
  }

  const ghMergeable = input.githubMergeable;
  const ghState = (input.githubMergeableState || '').toLowerCase();

  if (tree.hasConflict) {
    return {
      state: 'VERIFIED_CONFLICT',
      reason: 'merge_tree_conflict',
      conflicting_paths: tree.conflictingPaths,
      merge_base: tree.mergeBase,
      github_mergeable: ghMergeable,
      github_mergeable_state: ghState || null,
    };
  }

  if (ghMergeable === false || ghState === 'dirty' || ghState === 'conflicting') {
    return {
      state: 'VERIFIED_CONFLICT',
      reason: 'github_mergeable_false',
      conflicting_paths: tree.conflictingPaths,
      merge_base: tree.mergeBase,
      github_mergeable: ghMergeable,
      github_mergeable_state: ghState || null,
    };
  }

  const mainBehind = (() => {
    try {
      const mb = tree.mergeBase;
      const mainSha = execSync(`git rev-parse ${main}`, { cwd: repoRoot, encoding: 'utf8' }).trim();
      return mb !== mainSha;
    } catch {
      return false;
    }
  })();

  const behind = input.mainAdvanced === true || ghState === 'behind' || mainBehind;

  if (ghMergeable === null || ghMergeable === undefined) {
    if (tree.hasConflict) {
      return stateResult('VERIFIED_CONFLICT', 'merge_tree_only');
    }
    if (behind) {
      return {
        state: 'UNRELATED_MAIN_ADVANCEMENT',
        reason: 'local_preflight_main_advanced_clean',
        merge_base: tree.mergeBase,
        github_mergeable: null,
        github_mergeable_state: null,
      };
    }
    return {
      state: 'MERGEABLE',
      reason: 'local_preflight_merge_tree_clean',
      merge_base: tree.mergeBase,
      github_mergeable: null,
      github_mergeable_state: null,
    };
  }

  if (
    behind &&
    ghMergeable === true &&
    (ghState === 'clean' || ghState === 'unstable' || ghState === 'behind' || !ghState)
  ) {
    return {
      state: 'UNRELATED_MAIN_ADVANCEMENT',
      reason: 'main_advanced_merge_tree_clean',
      merge_base: tree.mergeBase,
      github_mergeable: ghMergeable,
      github_mergeable_state: ghState || null,
    };
  }

  return {
    state: 'MERGEABLE',
    reason: 'merge_tree_clean',
    merge_base: tree.mergeBase,
    github_mergeable: ghMergeable,
    github_mergeable_state: ghState || null,
  };
}

/**
 * @param {MergeabilityState} state
 * @param {string} reason
 */
function stateResult(state, reason) {
  return { state, reason, conflicting_paths: [], merge_base: null };
}

export function suggestRecoveryPaths(classification) {
  if (classification.state !== 'VERIFIED_CONFLICT') {
    return [];
  }
  const paths = classification.conflicting_paths || [];
  const hints = [];
  if (paths.some((p) => p.includes('package.json'))) {
    hints.push('mechanical-conflict-recover.sh --mode packages');
  }
  if (paths.some((p) => p.includes('production-database-guard-bundle.manifest.sha256'))) {
    hints.push('mechanical-conflict-recover.sh --mode guard');
  }
  if (paths.some((p) => p.includes('PROGRESS_LEDGER.md'))) {
    hints.push('mechanical-conflict-recover.sh --mode ledger');
  }
  return hints;
}