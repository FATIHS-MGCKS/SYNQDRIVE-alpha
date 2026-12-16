#!/usr/bin/env node
/**
 * MCE P2 + V1.1 (corrected) — fail-closed PR diff classifier.
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

const LEDGER_FRAGMENT_RE =
  /^architecture\/merge-orchestration-infrastructure\/ledger\/events\/.+\.json$/;

const VALID_MATRICES = new Set(['full', 'docs_fast', 'evidence_ledger_fast', 'unknown']);

const FULL_MATRIX_PREFIXES = [
  'backend/src/',
  'frontend/src/',
  'backend/prisma/',
  'backend/package.json',
  'frontend/package.json',
  'backend/package-lock.json',
  'frontend/package-lock.json',
  'architecture/scripts/moi/',
  'AGENTS.md',
  'architecture/CURSOR_PROJECTS_COORDINATOR.md',
  'architecture/SYNQDRIVE_RENTAL_ARCHITECTURE.md',
  'architecture/scripts/validate-module-registry',
  'architecture/MODULE_AUTHORITY_STANDARD.md',
  'architecture/platform-reorientation/PROGRESS_LEDGER.md',
  'architecture/platform-reorientation/audits/merge-ci-efficiency/evidence/reconcile-admissions/',
];

/** Classifier / fast-path implementation must dogfood full certification. */
const DOGFOOD_PATH_PREFIXES = [
  'architecture/scripts/mce/',
  '.github/workflows/master-dashboard-certification.yml',
  '.github/workflows/module-registry-governance.yml',
  '.github/workflows/moi-ledger-validate.yml',
  '.github/workflows/moi-certification-validate.yml',
];

const DOCS_FAST_ALLOWED_PREFIXES = [
  'architecture/platform-reorientation/audits/merge-ci-efficiency/evidence/',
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

const AUTHORITY_PATH_MARKERS = [
  '/CURRENT_STATE.md',
  '/CHANGE_LEDGER.md',
  '/AGENT_CONTRACT.md',
  '/machine-graph.json',
  '/human-graph.json',
  'reconcile-admissions/',
  'MCE_LEDGER_RECONCILE_ADMISSION',
  'SYNQDRIVE_RENTAL_ARCHITECTURE.md',
];

const FORBIDDEN_CONTENT_SNIPPETS = [
  'mce.ledger.reconcile.admission.',
  '"operation": "MCE_LEDGER_RECONCILE"',
  'MOI_LEDGER_FROZEN_SNAPSHOT',
  'allows_frozen_snapshot_edit',
];

/**
 * @param {string} p
 */
export function isLedgerFragmentPath(p) {
  return LEDGER_FRAGMENT_RE.test(p);
}

/**
 * @param {string} relPath
 * @param {string} content
 */
export function validateFastPathFileContent(relPath, content) {
  if (!content) {
    return { ok: false, reason: 'empty_content' };
  }
  for (const snip of FORBIDDEN_CONTENT_SNIPPETS) {
    if (content.includes(snip)) {
      return { ok: false, reason: `forbidden_content:${snip}` };
    }
  }
  if (relPath.endsWith('.json') && isLedgerFragmentPath(relPath)) {
    let data;
    try {
      data = JSON.parse(content);
    } catch {
      return { ok: false, reason: 'ledger_fragment_invalid_json' };
    }
    if (data.schema !== 'moi.ledger.event.v1') {
      return { ok: false, reason: 'ledger_fragment_wrong_schema' };
    }
    if (!data.event_id || !data.workstream_id) {
      return { ok: false, reason: 'ledger_fragment_missing_identity' };
    }
  }
  if (relPath.endsWith('.json') && !isLedgerFragmentPath(relPath)) {
    if (content.includes('"authorized"') && content.includes('MCE_LEDGER')) {
      return { ok: false, reason: 'evidence_json_looks_like_admission' };
    }
  }
  for (const m of AUTHORITY_PATH_MARKERS) {
    if (relPath.includes(m) && !relPath.includes('/evidence/')) {
      return { ok: false, reason: `authority_path:${m}` };
    }
  }
  return { ok: true };
}

/**
 * @param {string} p
 */
function isEvidenceMarkdownPath(p) {
  if (!p.endsWith('.md')) return false;
  if (DOCS_FAST_ALLOWED_PREFIXES.some((pref) => p.startsWith(pref))) return true;
  if (p.startsWith('architecture/') && p.includes('/evidence/')) return true;
  if (
    p.startsWith('architecture/platform-reorientation/audits/merge-ci-efficiency/') &&
    p.endsWith('.md')
  ) {
    return true;
  }
  return false;
}

/**
 * @param {string} p
 */
function pathAllowedInFastPath(p) {
  if (isLedgerFragmentPath(p)) return true;
  if (isEvidenceMarkdownPath(p)) return true;
  if (
    p.endsWith('.json') &&
    DOCS_FAST_ALLOWED_PREFIXES.some((pref) => p.startsWith(pref)) &&
    p.includes('/evidence/')
  ) {
    return true;
  }
  return false;
}

/**
 * @typedef {{ path: string, status: string }} DiffEntry
 */

/**
 * @param {DiffEntry[]} entries
 * @param {{ readFileAtHead?: (p: string) => string|null }} [ctx]
 */
export function classifyDiffEntries(entries, ctx = {}) {
  const failUnknown = (reason) => ({
    p2b5_matrix: 'unknown',
    p2b5_heavy_matrix_required: true,
    module_registry_required: true,
    reason,
  });

  if (!entries.length) {
    return failUnknown('empty_diff');
  }

  for (const { path: p } of entries) {
    if (DOGFOOD_PATH_PREFIXES.some((pref) => p === pref || p.startsWith(pref))) {
      return fullResult('dogfood_classifier_or_workflow_change');
    }
    if (p.startsWith('.github/workflows/')) {
      return fullResult(`workflow_change:${p}`);
    }
  }

  for (const { path: p } of entries) {
    const hit = FULL_MATRIX_PREFIXES.find(
      (prefix) => p === prefix.replace(/\/$/, '') || p.startsWith(prefix),
    );
    if (hit) {
      return fullResult(`excluded_path:${p}`);
    }
  }

  const registrySensitive = entries.some(
    ({ path: p }) =>
      p === 'AGENTS.md' ||
      p === '.cursor/rules/Architectur-Updates.mdc' ||
      p.includes('SYNQDRIVE_RENTAL_ARCHITECTURE.md') ||
      p.startsWith('architecture/scripts/validate-module-registry'),
  );
  if (registrySensitive) {
    return fullResult('registry_sensitive_path');
  }

  for (const entry of entries) {
    const { path: p, status } = entry;
    if (AUTHORITY_PATH_MARKERS.some((m) => p.includes(m))) {
      return fullResult(`authority_or_admission_path:${p}`);
    }
    if (isLedgerFragmentPath(p)) {
      if (status !== 'A') {
        return fullResult(`ledger_fragment_${status}_not_allowed`);
      }
    }
    if (status === 'D' && !isLedgerFragmentPath(p)) {
      return failUnknown(`deletion_outside_append_only:${p}`);
    }
    if (!pathAllowedInFastPath(p)) {
      return failUnknown(`path_not_allowlisted:${p}`);
    }
  }

  const read =
    ctx.readFileAtHead ||
    ((rel) => {
      try {
        return fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
      } catch {
        return null;
      }
    });

  for (const { path: p, status } of entries) {
    if (status === 'A' || status === 'M') {
      const content = read(p);
      const v = validateFastPathFileContent(p, content || '');
      if (!v.ok) {
        return fullResult(`content_gate:${v.reason}:${p}`);
      }
    }
  }

  const hasFragment = entries.some((e) => isLedgerFragmentPath(e.path));
  const hasDocs = entries.some((e) => !isLedgerFragmentPath(e.path));

  if (hasFragment) {
    return {
      p2b5_matrix: 'evidence_ledger_fast',
      p2b5_heavy_matrix_required: false,
      module_registry_required: false,
      reason: hasDocs ? 'evidence_plus_ledger_fragment_add' : 'ledger_fragment_add_only',
    };
  }

  return {
    p2b5_matrix: 'docs_fast',
    p2b5_heavy_matrix_required: false,
    module_registry_required: false,
    reason: 'qualified_evidence_docs_only',
  };
}

/** @param {string[]} paths @deprecated use classifyDiffEntries */
export function classifyChangedPaths(paths) {
  return classifyDiffEntries(
    paths.map((p) => ({ path: p, status: 'M' })),
    {},
  );
}

function fullResult(reason) {
  return {
    p2b5_matrix: 'full',
    p2b5_heavy_matrix_required: true,
    module_registry_required: true,
    reason,
  };
}

/**
 * @param {string} baseSha
 * @param {string} headSha
 * @param {string} [repoRoot]
 * @returns {DiffEntry[]}
 */
export function listPrDiffEntries(baseSha, headSha, repoRoot = REPO_ROOT) {
  const mergeBase = execSync(`git merge-base ${baseSha} ${headSha}`, {
    cwd: repoRoot,
    encoding: 'utf8',
  }).trim();
  const raw = execSync(`git diff --name-status ${mergeBase}...${headSha}`, {
    cwd: repoRoot,
    encoding: 'utf8',
  });
  const entries = [];
  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parts = trimmed.split(/\s+/);
    const status = parts[0].charAt(0);
    let filePath = parts[parts.length - 1];
    if (status === 'R' || status === 'C') {
      filePath = parts[2];
    }
    entries.push({ path: filePath, status });
  }
  return entries;
}

/**
 * @param {{ baseSha?: string, headSha?: string, event?: string, repoRoot?: string }} [options]
 */
export function classifyPrDiff(options = {}) {
  const event = options.event || process.env.GITHUB_EVENT_NAME;
  if (event !== 'pull_request') {
    return fullResult('not_pull_request');
  }

  const repoRoot = options.repoRoot || REPO_ROOT;
  const base =
    options.baseSha ||
    process.env.GITHUB_BASE_SHA ||
    execSync('git merge-base HEAD origin/main', {
      cwd: repoRoot,
      encoding: 'utf8',
    }).trim();
  const head = options.headSha || process.env.GITHUB_HEAD_SHA;
  if (!head) {
    return fullResult('missing_head_sha');
  }

  let entries;
  try {
    entries = listPrDiffEntries(base, head, repoRoot);
  } catch (err) {
    return fullResult(`diff_enumeration_failed:${err.message || err}`);
  }

  const headReader = (rel) => {
    try {
      return execSync(`git show ${head}:${rel}`, {
        cwd: repoRoot,
        encoding: 'utf8',
      });
    } catch {
      return null;
    }
  };

  const result = classifyDiffEntries(entries, { readFileAtHead: headReader });
  if (!VALID_MATRICES.has(result.p2b5_matrix)) {
    return fullResult('invalid_classifier_matrix');
  }
  if (result.p2b5_matrix === 'unknown') {
    result.p2b5_heavy_matrix_required = true;
    result.module_registry_required = true;
  }
  return result;
}

function emitGithubOutputs(result) {
  if (!VALID_MATRICES.has(result.p2b5_matrix)) {
    result = fullResult('invalid_classifier_output');
  }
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