#!/usr/bin/env node
/**
 * Regenerate pinned SHA256 manifests after package.json reconciliation (fail-closed).
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

const REGEN_SCRIPTS = [
  {
    id: 'production-database-guard-bundle',
    script: 'backend/scripts/ops/update-production-database-guard-bundle-manifest.sh',
    sha256: 'backend/scripts/ops/contracts/production-database-guard-bundle.manifest.sha256',
  },
];

/**
 * @param {{ dryRun?: boolean, repoRoot?: string }} opts
 */
export function regeneratePinnedSha256Manifests(opts = {}) {
  const repoRoot = opts.repoRoot || REPO_ROOT;
  const dryRun = Boolean(opts.dryRun);
  const touched = [];

  for (const entry of REGEN_SCRIPTS) {
    const scriptPath = path.join(repoRoot, entry.script);
    if (!fs.existsSync(scriptPath)) {
      throw new Error(`missing regen script: ${entry.script}`);
    }
    if (dryRun) {
      touched.push(entry.id);
      continue;
    }
    execSync(`bash "${scriptPath}"`, { cwd: repoRoot, stdio: 'inherit' });
    const shaPath = path.join(repoRoot, entry.sha256);
    if (!fs.existsSync(shaPath)) {
      throw new Error(`regen did not produce ${entry.sha256}`);
    }
    touched.push(entry.id);
  }
  return touched;
}

const isCli = process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]));
if (isCli || process.argv[1]?.includes('mce-sha256-manifest-regen.mjs')) {
  const dryRun = process.argv.includes('--dry-run');
  const ids = regeneratePinnedSha256Manifests({ dryRun });
  console.log(JSON.stringify({ regenerated: ids, dry_run: dryRun }));
}