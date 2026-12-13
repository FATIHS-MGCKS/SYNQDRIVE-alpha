import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from './ledger-constants.mjs';

const WORKFLOWS_DIR = path.join(REPO_ROOT, '.github/workflows');

/** Workflows allowed to omit PR supersede (documented exceptions). */
const EXEMPT = new Set([
  'trip-fsm-production-readiness.yml', // main branch: cancel-in-progress=false by design
  'i18n-authority-protection.yml', // pull_request_target: do not edit via PR (startup_failure / security)
]);

/**
 * PR workflows should cancel superseded runs on the same ref (Coordinator CI efficiency).
 */
export function verifyWorkflowSupersedePolicy(workflowsDir = WORKFLOWS_DIR) {
  const missing = [];
  for (const file of fs.readdirSync(workflowsDir)) {
    if (!file.endsWith('.yml') && !file.endsWith('.yaml')) continue;
    if (EXEMPT.has(file)) continue;
    const text = fs.readFileSync(path.join(workflowsDir, file), 'utf8');
    if (!text.includes('pull_request')) continue;
    if (!text.includes('concurrency:')) {
      missing.push(`${file}: no concurrency block`);
      continue;
    }
    if (!text.includes('cancel-in-progress: true')) {
      missing.push(`${file}: missing cancel-in-progress: true`);
    }
  }
  if (missing.length) {
    throw new Error(
      `Workflow supersede policy violations (MOI-OD-015):\n${missing.map((m) => `- ${m}`).join('\n')}`,
    );
  }
}