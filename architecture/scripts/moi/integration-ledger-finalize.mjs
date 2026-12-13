import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync } from 'node:child_process';
import crypto from 'node:crypto';

/**
 * Render ledger at integration candidate commit in isolated worktree.
 * @param {string} integrationCandidateSha
 * @param {string} repoRoot
 */
export function finalizeLedgerOnIntegrationCandidate(integrationCandidateSha, repoRoot = process.cwd()) {
  const worktreeRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'moi-int-cand-'));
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
    const ledgerPath = path.join(
      worktreeRoot,
      'architecture/platform-reorientation/PROGRESS_LEDGER.md',
    );
    const hash = crypto.createHash('sha256').update(fs.readFileSync(ledgerPath)).digest('hex');
    return {
      integration_ledger_sha256: hash,
      integration_candidate_sha: integrationCandidateSha,
      worktree: worktreeRoot,
    };
  } finally {
    try {
      execSync(`git worktree remove --force "${worktreeRoot}"`, { cwd: repoRoot, stdio: 'pipe' });
    } catch {
      /* ignore cleanup errors */
    }
  }
}