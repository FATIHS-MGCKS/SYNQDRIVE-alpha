#!/usr/bin/env node
/**
 * MCE P2 — fail-closed PR diff classifier for docs-only fast path + registry governance.
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

const FULL_MATRIX_PREFIXES = [
  'backend/src/',
  'frontend/src/',
  'backend/prisma/',
  'backend/package.json',
  'frontend/package.json',
  'backend/package-lock.json',
  'frontend/package-lock.json',
  '.github/workflows/',
  'architecture/merge-orchestration-infrastructure/ledger/events/',
  'architecture/scripts/moi/',
  'AGENTS.md',
  'architecture/CURSOR_PROJECTS_COORDINATOR.md',
  'architecture/SYNQDRIVE_RENTAL_ARCHITECTURE.md',
  'architecture/scripts/validate-module-registry',
  'architecture/MODULE_AUTHORITY_STANDARD.md',
];

const DOCS_FAST_ALLOWED_PREFIXES = [
  'architecture/platform-reorientation/audits/',
  'architecture/platform-reorientation/evidence/',
  'architecture/high-mobility/evidence/',
  'architecture/platform-admin/evidence/',
  'architecture/billing-saas/',
  'architecture/merge-orchestration-infrastructure/evidence/',
  'architecture/outbound-email/evidence/',
  'architecture/prospects/evidence/',
  'architecture/users-and-invites/evidence/',
  'architecture/whatsapp/',
];

/**
 * @param {string[]} paths
 */
export function classifyChangedPaths(paths) {
  if (!paths.length) {
    return {
      p2b5_matrix: 'unknown',
      module_registry_required: true,
      reason: 'empty_diff',
    };
  }

  for (const p of paths) {
    const hit = FULL_MATRIX_PREFIXES.find(
      (prefix) => p === prefix.replace(/\/$/, '') || p.startsWith(prefix),
    );
    if (hit) {
      return {
        p2b5_matrix: 'full',
        module_registry_required: true,
        reason: `excluded_path:${p}`,
      };
    }
  }

  const registrySensitive = paths.some(
    (p) =>
      p === 'AGENTS.md' ||
      p === '.cursor/rules/Architectur-Updates.mdc' ||
      p.startsWith('architecture/SYNQDRIVE_RENTAL_ARCHITECTURE.md') ||
      p.includes('SYNQDRIVE_RENTAL_ARCHITECTURE.md') ||
      p.startsWith('architecture/scripts/validate-module-registry'),
  );

  if (registrySensitive) {
    return {
      p2b5_matrix: 'full',
      module_registry_required: true,
      reason: 'registry_sensitive_path',
    };
  }

  const allDocsFastEligible = paths.every((p) => {
    if (p.endsWith('.md') && p.startsWith('architecture/')) {
      if (p.includes('/evidence/') || p.includes('/audits/')) return true;
      if (DOCS_FAST_ALLOWED_PREFIXES.some((pref) => p.startsWith(pref))) return true;
      return false;
    }
    if (DOCS_FAST_ALLOWED_PREFIXES.some((pref) => p.startsWith(pref))) return true;
    return false;
  });

  if (!allDocsFastEligible) {
    return {
      p2b5_matrix: 'unknown',
      module_registry_required: true,
      reason: 'path_outside_docs_fast_allowlist',
    };
  }

  return {
    p2b5_matrix: 'docs_fast',
    module_registry_required: false,
    reason: 'qualified_docs_only',
  };
}

/**
 * @param {{ baseSha?: string, event?: string }} [options]
 */
export function classifyPrDiff(options = {}) {
  const event = options.event || process.env.GITHUB_EVENT_NAME;
  if (event !== 'pull_request') {
    return {
      p2b5_matrix: 'full',
      module_registry_required: true,
      reason: 'not_pull_request',
    };
  }

  const base =
    options.baseSha ||
    process.env.GITHUB_BASE_SHA ||
    execSync('git merge-base HEAD origin/main', {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    }).trim();

  const raw = execSync(`git diff --name-only ${base}...HEAD`, {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  const paths = raw
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
  return classifyChangedPaths(paths);
}

function emitGithubOutputs(result) {
  const outFile = process.env.GITHUB_OUTPUT;
  const lines = [
    `p2b5_matrix=${result.p2b5_matrix}`,
    `module_registry_required=${result.module_registry_required ? 'true' : 'false'}`,
  ];
  const text = `${lines.join('\n')}\n`;
  if (outFile) {
    fs.appendFileSync(outFile, text);
  }
  process.stdout.write(`${JSON.stringify(result)}\n`);
}

const isCli =
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isCli) {
  const args = process.argv.slice(2);
  if (args.includes('--format=github')) {
    emitGithubOutputs(classifyPrDiff());
  } else {
    process.stdout.write(`${JSON.stringify(classifyPrDiff(), null, 2)}\n`);
  }
}