import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync } from 'node:child_process';
import crypto from 'node:crypto';
import { moiGitEnv } from './git-identity.mjs';

function run(cmd, cwd) {
  return execSync(cmd, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: moiGitEnv(),
  }).trim();
}

/**
 * Render ledger at integration candidate commit; recommit merge parents with finalized ledger tree.
 * @param {string} integrationCandidateSha
 * @param {string} repoRoot
 */
export function finalizeLedgerOnIntegrationCandidate(integrationCandidateSha, repoRoot = process.cwd()) {
  const worktreeRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'moi-int-cand-'));
  const ledgerRel = 'architecture/platform-reorientation/PROGRESS_LEDGER.md';
  try {
    execSync(`git worktree add --detach "${worktreeRoot}" ${integrationCandidateSha}`, {
      cwd: repoRoot,
      stdio: 'pipe',
    });
    execSync('node architecture/scripts/moi/moi-ledger-validate.mjs', {
      cwd: worktreeRoot,
      stdio: 'pipe',
    });
    execSync('node architecture/scripts/moi/moi-ledger-render.mjs --write', {
      cwd: worktreeRoot,
      stdio: 'pipe',
    });
    const ledgerPath = path.join(worktreeRoot, ledgerRel);
    const hash = crypto.createHash('sha256').update(fs.readFileSync(ledgerPath)).digest('hex');

    const parentsLine = run(`git rev-list --parents -n 1 ${integrationCandidateSha}`, repoRoot);
    const parentTokens = parentsLine.trim().split(/\s+/);
    const parents = parentTokens.slice(1);
    if (parents.length < 1) {
      throw new Error(`integration candidate ${integrationCandidateSha} has no parents for ledger finalize`);
    }

    run('git add -A', worktreeRoot);
    const certifiedTreeSha = run('git write-tree', worktreeRoot);
    const parentArgs = parents.map((p) => `-p ${p}`).join(' ');
    const certifiedIntegrationCandidateSha = run(
      `git commit-tree ${certifiedTreeSha} ${parentArgs} -m "moi-integration-candidate-ledger-finalized"`,
      repoRoot,
    );

    const preLedgerTreeSha = run(`git rev-parse ${integrationCandidateSha}^{tree}`, repoRoot);
    const treeChanged = preLedgerTreeSha !== certifiedTreeSha;
    const commitChanged = certifiedIntegrationCandidateSha !== integrationCandidateSha;
    const ledgerIncorporated = treeChanged || commitChanged;

    return {
      integration_ledger_sha256: hash,
      integration_candidate_sha: integrationCandidateSha,
      certified_integration_candidate_sha: certifiedIntegrationCandidateSha,
      certified_tree_sha: certifiedTreeSha,
      pre_ledger_merge_tree_sha: preLedgerTreeSha,
      ledger_incorporated: ledgerIncorporated,
    };
  } finally {
    try {
      execSync(`git worktree remove --force "${worktreeRoot}"`, { cwd: repoRoot, stdio: 'pipe' });
    } catch {
      /* ignore cleanup errors */
    }
  }
}