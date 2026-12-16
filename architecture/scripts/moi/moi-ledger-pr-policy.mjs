#!/usr/bin/env node
/**
 * MCE P1 + hotfix — fail-closed PR/push policy for ledger fragments vs reconcile.
 * Labels are ignored. Reconcile requires a single-use admission file per operation.
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { LEDGER_REL, REPO_ROOT as DEFAULT_REPO_ROOT } from './ledger-constants.mjs';

function policyRoot(options = {}) {
  return options.repoRoot || process.env.MCE_LEDGER_POLICY_REPO_ROOT || DEFAULT_REPO_ROOT;
}

function ledgerPath(root) {
  return path.join(root, LEDGER_REL);
}
import { parseLedgerSections } from './ledger-lib.mjs';

/** @deprecated — do not modify on main; per-operation admissions only */
export const MCE_RECONCILE_ADMISSION_REL =
  'architecture/platform-reorientation/audits/merge-ci-efficiency/evidence/MCE_LEDGER_RECONCILE_ADMISSION.json';

export const RECONCILE_ADMISSIONS_DIR_REL =
  'architecture/platform-reorientation/audits/merge-ci-efficiency/evidence/reconcile-admissions';

const ADMISSION_SCHEMA = 'mce.ledger.reconcile.admission.v2';

/**
 * @param {string} raw
 * @param {{ pullRequest?: number, ledgerBaseSha?: string, admissionPath?: string }} ctx
 */
export function parseReconcileAdmission(raw, ctx = {}) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch (err) {
    throw new Error(`Reconcile admission JSON invalid: ${err.message}`);
  }
  if (data.schema !== ADMISSION_SCHEMA) {
    throw new Error(`Reconcile admission schema must be ${ADMISSION_SCHEMA}`);
  }
  if (data.authorized !== true) {
    throw new Error('Reconcile admission authorized must be true');
  }
  if (data.operation !== 'MCE_LEDGER_RECONCILE') {
    throw new Error('Reconcile admission operation must be MCE_LEDGER_RECONCILE');
  }
  if (typeof data.admission_id !== 'string' || !data.admission_id) {
    throw new Error('Reconcile admission admission_id is required');
  }
  if (typeof data.target_pull_request !== 'number' || data.target_pull_request < 1) {
    throw new Error('Reconcile admission target_pull_request is required');
  }
  if (
    typeof data.ledger_base_sha !== 'string' ||
    !/^[0-9a-f]{40}$/i.test(data.ledger_base_sha)
  ) {
    throw new Error('Reconcile admission ledger_base_sha must be a 40-char git SHA');
  }
  if (typeof data.issued_at !== 'string' || !data.issued_at) {
    throw new Error('Reconcile admission issued_at is required');
  }
  if (ctx.pullRequest != null && data.target_pull_request !== ctx.pullRequest) {
    throw new Error(
      `Reconcile admission target_pull_request=${data.target_pull_request} does not match PR #${ctx.pullRequest}`,
    );
  }
  if (
    ctx.ledgerBaseSha &&
    data.ledger_base_sha.toLowerCase() !== ctx.ledgerBaseSha.toLowerCase()
  ) {
    throw new Error(
      'Reconcile admission ledger_base_sha does not match PR base / push parent',
    );
  }
  if (ctx.admissionPath) {
    const base = path.basename(ctx.admissionPath);
    const expected = `${data.admission_id}.json`;
    if (base !== expected) {
      throw new Error(
        `Admission file must be named reconcile-admissions/${expected}`,
      );
    }
  }
  if (data.expires_at) {
    const exp = Date.parse(data.expires_at);
    if (Number.isNaN(exp) || exp < Date.now()) {
      throw new Error('Reconcile admission expires_at is missing or in the past');
    }
  }
  return data;
}

/**
 * @param {string} baseRef
 * @param {string} [headRef]
 * @returns {string[]}
 */
export function listChangedFiles(baseRef, headRef = 'HEAD', repoRoot) {
  const root = repoRoot || policyRoot();
  const range =
    headRef === 'HEAD'
      ? `${baseRef}...HEAD`
      : `${baseRef}..${headRef}`;
  return execSync(`git diff --name-only ${range}`, {
    cwd: root,
    encoding: 'utf8',
  })
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * @param {string[]} names
 * @param {string} [repoRoot]
 */
export function assertFragmentsOnlyScope(names, repoRoot) {
  const root = repoRoot || policyRoot();
  const forbidden = [];
  for (const n of names) {
    if (n === LEDGER_REL) forbidden.push(n);
    if (n === MCE_RECONCILE_ADMISSION_REL) {
      if (fs.existsSync(path.join(root, n))) {
        forbidden.push(n);
      }
      continue;
    }
    if (n.startsWith(`${RECONCILE_ADMISSIONS_DIR_REL}/`) && n.endsWith('.json')) {
      forbidden.push(n);
    }
  }
  if (forbidden.length) {
    throw new Error(
      `Ordinary fragments-only change must not modify central ledger or admission artifacts: ${forbidden.join(', ')}`,
    );
  }
}

/**
 * @param {string} baseSha
 * @returns {boolean}
 */
export function ledgerRelChangedInDiff(baseSha, headRef, repoRoot) {
  const root = repoRoot || policyRoot();
  let base = baseSha;
  if (!base) {
    base = execSync('git merge-base HEAD origin/main', {
      cwd: root,
      encoding: 'utf8',
    }).trim();
  }
  const names = listChangedFiles(base, headRef, repoRoot);
  return names.includes(LEDGER_REL);
}

/**
 * @param {string} ref
 * @returns {string|null}
 */
function gitShowLedger(ref, repoRoot) {
  try {
    return execSync(`git show ${ref}:${LEDGER_REL}`, {
      cwd: repoRoot,
      encoding: 'utf8',
    });
  } catch {
    return null;
  }
}

/**
 * @param {string} baseSha
 * @param {string} [headRef]
 * @returns {{ path: string, status: 'added'|'modified' }[]}
 */
function admissionFilesInDiff(baseSha, headRef, repoRoot) {
  const names = listChangedFiles(baseSha, headRef, repoRoot);
  return names
    .filter((n) => n.startsWith(`${RECONCILE_ADMISSIONS_DIR_REL}/`) && n.endsWith('.json'))
    .map((p) => {
      let status = 'modified';
      try {
        execSync(`git cat-file -e ${baseSha}:${p}`, {
          cwd: repoRoot,
          stdio: 'ignore',
        });
      } catch {
        status = 'added';
      }
      return { path: p, status };
    });
}

/**
 * @param {string} baseSha
 * @param {string} [headRef]
 * @param {{ pullRequest?: number }} ctx
 */
function loadReconcileAdmissionFromDiff(baseSha, headRef, ctx, repoRoot) {
  if (listChangedFiles(baseSha, headRef, repoRoot).includes(MCE_RECONCILE_ADMISSION_REL)) {
    throw new Error(
      'Shared MCE_LEDGER_RECONCILE_ADMISSION.json is retired — add reconcile-admissions/<admission_id>.json in this PR only',
    );
  }
  const admissions = admissionFilesInDiff(baseSha, headRef, repoRoot);
  const added = admissions.filter((a) => a.status === 'added');
  if (added.length !== 1) {
    throw new Error(
      `Reconcile PR must add exactly one new file under ${RECONCILE_ADMISSIONS_DIR_REL}/ (found added=${added.length})`,
    );
  }
  if (admissions.some((a) => a.status === 'modified')) {
    throw new Error('Existing reconcile admission files are immutable — add a new admission file');
  }
  const rel = added[0].path;
  const abs = path.join(repoRoot, rel);
  const admission = parseReconcileAdmission(fs.readFileSync(abs, 'utf8'), {
    pullRequest: ctx.pullRequest,
    ledgerBaseSha: baseSha,
    admissionPath: rel,
  });
  return { admission, admissionRel: rel };
}

/**
 * @returns {{ mode: 'fragments-only'|'reconcile', admission?: object }}
 */
export function resolveValidateMode(options = {}) {
  const event =
    Object.prototype.hasOwnProperty.call(options, 'event')
      ? options.event
      : process.env.GITHUB_EVENT_NAME;
  const headRef =
    options.headSha ||
    process.env.GITHUB_HEAD_SHA ||
    options.headRef ||
    'HEAD';
  const repoRoot = policyRoot(options);

  let baseSha = options.baseSha || process.env.GITHUB_BASE_SHA;
  if (event === 'push') {
    baseSha =
      options.beforeSha ||
      process.env.GITHUB_BEFORE_SHA ||
      process.env.GITHUB_EVENT_BEFORE;
    const afterSha =
      options.afterSha || process.env.GITHUB_SHA || process.env.GITHUB_EVENT_AFTER;
    if (!baseSha || /^0+$/.test(baseSha)) {
      return { mode: 'fragments-only' };
    }
    const names = listChangedFiles(baseSha, afterSha, repoRoot);
    if (!ledgerRelChangedInDiff(baseSha, afterSha, repoRoot)) {
      assertFragmentsOnlyScope(names, repoRoot);
      return { mode: 'fragments-only' };
    }
    const admissions = admissionFilesInDiff(baseSha, afterSha, repoRoot);
    const added = admissions.filter((a) => a.status === 'added');
    if (added.length !== 1) {
      throw new Error(
        `Main push with PROGRESS_LEDGER.md must carry exactly one new reconcile-admissions/*.json (added=${added.length})`,
      );
    }
    const rel = added[0].path;
    const admission = parseReconcileAdmission(
      fs.readFileSync(path.join(repoRoot, rel), 'utf8'),
      { ledgerBaseSha: baseSha, admissionPath: rel },
    );
    validateFrozenAdmission(baseSha, afterSha, admission, repoRoot);
    return { mode: 'reconcile', admission };
  }

  if (event !== 'pull_request' && !options.forcePrPolicy) {
    return { mode: 'fragments-only' };
  }

  if (!baseSha) {
    baseSha = execSync('git merge-base HEAD origin/main', {
      cwd: repoRoot,
      encoding: 'utf8',
    }).trim();
  }

  const changed = listChangedFiles(baseSha, headRef, repoRoot);
  if (!ledgerRelChangedInDiff(baseSha, headRef, repoRoot)) {
    assertFragmentsOnlyScope(changed, repoRoot);
    return { mode: 'fragments-only' };
  }

  const prNumber = options.pullRequest ?? numberFromEnv();
  const { admission } = loadReconcileAdmissionFromDiff(
    baseSha,
    headRef,
    { pullRequest: prNumber },
    repoRoot,
  );
  validateFrozenAdmission(baseSha, headRef, admission, repoRoot);

  return { mode: 'reconcile', admission };
}

/**
 * @param {string} baseSha
 * @param {string} headRef
 * @param {object} admission
 */
function validateFrozenAdmission(baseSha, headRef, admission, repoRoot) {
  const baseLedger = gitShowLedger(baseSha, repoRoot);
  const headLedger =
    headRef === 'HEAD'
      ? fs.readFileSync(ledgerPath(repoRoot), 'utf8')
      : execSync(`git show ${headRef}:${LEDGER_REL}`, {
          cwd: repoRoot,
          encoding: 'utf8',
        });
  if (baseLedger && headLedger) {
    const baseParts = parseLedgerSections(baseLedger);
    const headParts = parseLedgerSections(headLedger);
    const frozenChanged = baseParts.prefix !== headParts.prefix;
    if (frozenChanged && admission.allows_frozen_snapshot_edit !== true) {
      throw new Error(
        'Frozen snapshot zone edit requires allows_frozen_snapshot_edit=true on reconcile admission',
      );
    }
  }
}

function numberFromEnv() {
  const raw =
    process.env.GITHUB_PULL_REQUEST_NUMBER ||
    process.env.GITHUB_PR_NUMBER ||
    process.env.PR_NUMBER;
  if (!raw) return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
}

const isCli =
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isCli) {
  try {
    const { mode } = resolveValidateMode();
    process.stdout.write(`${mode}\n`);
  } catch (err) {
    console.error(`moi-ledger-pr-policy: FAIL ${err.message || err}`);
    process.exit(1);
  }
}