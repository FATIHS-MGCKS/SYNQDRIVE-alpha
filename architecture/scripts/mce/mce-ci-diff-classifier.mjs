#!/usr/bin/env node
/**
 * MCE P2 + V1.1 — fail-closed PR diff classifier (docs_fast, evidence_ledger_fast, full, unknown).
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

const LEDGER_FRAGMENT_RE =
  /^architecture\/merge-orchestration-infrastructure\/ledger\/events\/.+\.json$/;

const FULL_MATRIX_PREFIXES = [
  'backend/src/',
  'frontend/src/',
  'backend/prisma/',
  'backend/package.json',
  'frontend/package.json',
  'backend/package-lock.json',
  'frontend/package-lock.json',
  '.github/workflows/',
  'architecture/scripts/moi/',
  'AGENTS.md',
  'architecture/CURSOR_PROJECTS_COORDINATOR.md',
  'architecture/SYNQDRIVE_RENTAL_ARCHITECTURE.md',
  'architecture/scripts/validate-module-registry',
  'architecture/MODULE_AUTHORITY_STANDARD.md',
  'architecture/platform-reorientation/PROGRESS_LEDGER.md',
  'architecture/platform-reorientation/audits/merge-ci-efficiency/evidence/reconcile-admissions/',
];

const DOCS_FAST_ALLOWED_PREFIXES = [
  'architecture/platform-reorientation/audits/',
  'architecture/platform-reorientation/evidence/',
  'architecture/high-mobility/evidence/',
  'architecture/platform-admin/evidence/',
  'architecture/billing-saas/plans/evidence/',
  'architecture/billing-saas/evidence/',
  'architecture/merge-orchestration-infrastructure/evidence/',
  'architecture/outbound-email/evidence/',
  'architecture/prospects/evidence/',
  'architecture/users-and-invites/evidence/',
  'architecture/whatsapp/evidence/',
];

/** Paths that always force full matrix even inside architecture/. */
const AUTHORITY_MARKERS = [
  '/CURRENT_STATE.md',
  '/CHANGE_LEDGER.md',
  '/AGENT_CONTRACT.md',
  '/machine-graph.json',
  '/human-graph.json',
];

/**
 * @param {string} p
 */
export function isNonAuthorityLedgerFragment(p) {
  return LEDGER_FRAGMENT_RE.test(p);
}

/**
 * @param {string} p
 */
function isEvidenceOnlyPath(p) {
  if (isNonAuthorityLedgerFragment(p)) return true;
  if (DOCS_FAST_ALLOWED_PREFIXES.some((pref) => p.startsWith(pref))) {
    if (p.endsWith('.md') || p.endsWith('.json')) {
      if (AUTHORITY_MARKERS.some((m) => p.includes(m) && !p.includes('/evidence/'))) {
        return false;
      }
      return true;
    }
  }
  if (p.endsWith('.md') && p.startsWith('architecture/')) {
    if (p.includes('/evidence/') || p.includes('/audits/merge-ci-efficiency/')) return true;
    return false;
  }
  return false;
}

/**
 * @param {string[]} paths
 */
export function classifyChangedPaths(paths) {
  if (!paths.length) {
    return {
      p2b5_matrix: 'unknown',
      p2b5_heavy_matrix_required: true,
      module_registry_required: true,
      reason: 'empty_diff',
    };
  }

  for (const p of paths) {
    const hit = FULL_MATRIX_PREFIXES.find(
      (prefix) => p === prefix.replace(/\/$/, '') || p.startsWith(prefix),
    );
    if (hit) {
      return fullResult(`excluded_path:${p}`);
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
    return fullResult('registry_sensitive_path');
  }

  const allEvidenceLedgerEligible = paths.every((p) => isEvidenceOnlyPath(p));

  if (!allEvidenceLedgerEligible) {
    return {
      p2b5_matrix: 'unknown',
      p2b5_heavy_matrix_required: true,
      module_registry_required: true,
      reason: 'path_outside_evidence_ledger_allowlist',
    };
  }

  const hasFragment = paths.some((p) => isNonAuthorityLedgerFragment(p));
  const hasDocsOnly = paths.some((p) => !isNonAuthorityLedgerFragment(p));

  if (hasFragment) {
    return {
      p2b5_matrix: 'evidence_ledger_fast',
      p2b5_heavy_matrix_required: false,
      module_registry_required: false,
      reason: hasDocsOnly ? 'evidence_plus_ledger_fragments' : 'ledger_fragments_only',
    };
  }

  return {
    p2b5_matrix: 'docs_fast',
    p2b5_heavy_matrix_required: false,
    module_registry_required: false,
    reason: 'qualified_docs_only',
  };
}

/**
 * @param {string} reason
 */
function fullResult(reason) {
  return {
    p2b5_matrix: 'full',
    p2b5_heavy_matrix_required: true,
    module_registry_required: true,
    reason,
  };
}

/**
 * @param {{ baseSha?: string, headSha?: string, event?: string }} [options]
 */
export function classifyPrDiff(options = {}) {
  const event = options.event || process.env.GITHUB_EVENT_NAME;
  if (event !== 'pull_request') {
    return fullResult('not_pull_request');
  }

  const base =
    options.baseSha ||
    process.env.GITHUB_BASE_SHA ||
    execSync('git merge-base HEAD origin/main', {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    }).trim();

  const head = options.headSha || process.env.GITHUB_HEAD_SHA || 'HEAD';
  const range = head === 'HEAD' ? `${base}...HEAD` : `${base}..${head}`;

  const raw = execSync(`git diff --name-only ${range}`, {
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
    `p2b5_heavy_matrix_required=${result.p2b5_heavy_matrix_required ? 'true' : 'false'}`,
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