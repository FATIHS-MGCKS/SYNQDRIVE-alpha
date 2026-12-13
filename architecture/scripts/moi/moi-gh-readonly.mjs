/**
 * Read-only GitHub CLI helpers for trusted MOI workflows (GITHUB_TOKEN / GH_TOKEN only).
 */
import { spawnSync } from 'node:child_process';

export const GH_TOKEN_ACTIONS_HINT =
  'To use GitHub CLI in a GitHub Actions workflow, set the GH_TOKEN environment variable.';

/** Fail closed when GH_TOKEN is missing (hosted Actions staging path). */
export function assertGhTokenPresent() {
  const token = process.env.GH_TOKEN?.trim();
  if (!token) {
    throw new Error(`GH_TOKEN required: ${GH_TOKEN_ACTIONS_HINT}`);
  }
}

/**
 * @param {string[]} ghArgs argv after `gh` (no shell)
 */
export function ghCliJson(ghArgs) {
  assertGhTokenPresent();
  const result = spawnSync('gh', ghArgs, {
    encoding: 'utf8',
    env: process.env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (result.status !== 0) {
    const err = (result.stderr || result.stdout || '').trim();
    throw new Error(err || `gh failed with exit ${result.status}`);
  }
  return JSON.parse(result.stdout);
}