#!/usr/bin/env node
/**
 * MCE P1 — fail-closed PR policy for PROGRESS_LEDGER.md vs fragment-only PRs.
 * Labels (e.g. moi-reconcile) are ignored. Authorized reconcile requires admission artifact.
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  LEDGER_PATH,
  LEDGER_REL,
  REPO_ROOT,
} from './ledger-constants.mjs';
import { parseLedgerSections } from './ledger-lib.mjs';

export const MCE_RECONCILE_ADMISSION_REL =
  'architecture/platform-reorientation/audits/merge-ci-efficiency/evidence/MCE_LEDGER_RECONCILE_ADMISSION.json';

const ADMISSION_SCHEMA = 'mce.ledger.reconcile.admission.v1';

/**
 * @param {string} raw
 */
export function parseReconcileAdmission(raw) {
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
  return data;
}

/**
 * @param {string} [baseSha]
 * @returns {boolean}
 */
export function ledgerRelChangedInDiff(baseSha) {
  const base = baseSha || process.env.GITHUB_BASE_SHA;
  if (!base) {
    const out = execSync(`git merge-base HEAD origin/main`, {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    }).trim();
    return ledgerRelChangedInDiff(out);
  }
  const names = execSync(`git diff --name-only ${base}...HEAD`, {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  })
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
  return names.includes(LEDGER_REL);
}

/**
 * @param {string} ref
 * @returns {string|null}
 */
function gitShowLedger(ref) {
  try {
    return execSync(`git show ${ref}:${LEDGER_REL}`, {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    });
  } catch {
    return null;
  }
}

/**
 * @returns {{ mode: 'fragments-only'|'reconcile'|'push-full', admission?: object }}
 */
export function resolveValidateMode(options = {}) {
  const event = process.env.GITHUB_EVENT_NAME || options.event;
  if (event !== 'pull_request' && !options.forcePrPolicy) {
    return { mode: 'push-full' };
  }

  const baseSha =
    options.baseSha ||
    process.env.GITHUB_BASE_SHA ||
    execSync('git merge-base HEAD origin/main', {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    }).trim();

  if (!ledgerRelChangedInDiff(baseSha)) {
    return { mode: 'fragments-only' };
  }

  const admissionPath = `${REPO_ROOT}/${MCE_RECONCILE_ADMISSION_REL}`;
  if (!fs.existsSync(admissionPath)) {
    throw new Error(
      'PROGRESS_LEDGER.md changed without MCE_LEDGER_RECONCILE_ADMISSION.json — labels alone are insufficient',
    );
  }
  const admission = parseReconcileAdmission(
    fs.readFileSync(admissionPath, 'utf8'),
  );

  const baseLedger = gitShowLedger(baseSha);
  const headLedger = fs.readFileSync(LEDGER_PATH, 'utf8');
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

  return { mode: 'reconcile', admission };
}

import { pathToFileURL } from 'node:url';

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