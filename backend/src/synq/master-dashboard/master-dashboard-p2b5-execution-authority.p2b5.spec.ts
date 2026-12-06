/**
 * FIX02 — single execution authority: manifest ↔ workflow ↔ package scripts parity.
 */
import { spawnSync } from 'node:child_process';
import * as path from 'node:path';

const REPO_ROOT = path.resolve(__dirname, '../../../../');
const ORCHESTRATOR = path.join(REPO_ROOT, 'backend/scripts/test/master-dashboard-p2b5-gate-orchestrator.mjs');

describe('P2B.5 execution authority parity', () => {
  it('canonical manifest validates and matches GitHub workflow invocations', () => {
    const res = spawnSync('node', [ORCHESTRATOR, '--validate'], { cwd: REPO_ROOT, encoding: 'utf8' });
    expect(res.status).toBe(0);
    expect(res.stdout).toContain('MANIFEST_AND_WORKFLOW_PARITY_OK');
  });
});