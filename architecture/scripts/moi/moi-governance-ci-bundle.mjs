#!/usr/bin/env node
/**
 * MCE V1.4 — single checkout candidate: run MOI governance validators once per workflow run.
 * Writes machine-readable results for per-check gate jobs.
 */
import { execSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveValidateMode } from './moi-ledger-pr-policy.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RESULTS_REL =
  process.env.MOI_GOVERNANCE_CI_RESULTS_REL ||
  'architecture/scripts/moi/moi-governance-ci-results.json';

const CHECKS = [
  'moi-ledger-validate',
  'moi-security-validate',
  'moi-certification-validate',
  'moi-ledger-render',
];

/** @typedef {{ status: 'pass'|'fail'|'skip', message?: string }} CheckResult */

/** @type {Record<string, CheckResult>} */
const results = Object.fromEntries(CHECKS.map((id) => [id, { status: 'skip' }]));

/**
 * @param {string} id
 * @param {() => void} fn
 */
function runCheck(id, fn) {
  try {
    fn();
    results[id] = { status: 'pass' };
  } catch (err) {
    results[id] = {
      status: 'fail',
      message: err instanceof Error ? err.message : String(err),
    };
  }
}

function includeRender() {
  const event = process.env.GITHUB_EVENT_NAME || '';
  return event === 'pull_request' || event === 'workflow_dispatch';
}

let ledgerArgs = '';
let policyMode = 'full';
let policyOk = false;
try {
  const resolved = resolveValidateMode();
  policyMode = resolved.mode;
  ledgerArgs = policyMode === 'fragments-only' ? '--layer-a-only' : '';
  policyOk = true;
} catch (err) {
  const message = err instanceof Error ? err.message : String(err);
  results['moi-certification-validate'] = { status: 'fail', message };
  for (const id of ['moi-ledger-validate', 'moi-security-validate', 'moi-ledger-render']) {
    if (results[id].status === 'skip') {
      results[id] = { status: 'fail', message: `blocked by certification policy: ${message}` };
    }
  }
}

if (policyOk) {
  runCheck('moi-ledger-validate', () => {
    execSync(
      `node architecture/scripts/moi/moi-ledger-validate.mjs ${ledgerArgs}`.trim(),
      { stdio: 'inherit' },
    );
    execSync('node --test architecture/scripts/moi/ledger-lib.test.mjs', {
      stdio: 'inherit',
    });
    execSync('node --test architecture/scripts/moi/moi-ledger-pr-policy.test.mjs', {
      stdio: 'inherit',
    });
    execSync('node --test architecture/scripts/moi/mce-ledger-hotfix-policy.test.mjs', {
      stdio: 'inherit',
    });
  });

  runCheck('moi-security-validate', () => {
    execSync('node architecture/scripts/moi/moi-security-validate.mjs', {
      stdio: 'inherit',
    });
  });

  if (includeRender()) {
    runCheck('moi-ledger-render', () => {
      execSync('node architecture/scripts/moi/moi-ledger-render.mjs > /tmp/moi-governance-render.md', {
        stdio: 'inherit',
        shell: true,
      });
    });
  } else {
    results['moi-ledger-render'] = {
      status: 'skip',
      message: 'render dry-run not required on push (pre-V1.4 moi-ledger-render.yml behavior)',
    };
  }

  const integratedOk =
    results['moi-ledger-validate'].status === 'pass' &&
    results['moi-security-validate'].status === 'pass';
  if (integratedOk) {
    try {
      execSync('node architecture/scripts/moi/moi-certification-validate.mjs', {
        stdio: 'inherit',
        env: { ...process.env, MOI_GOVERNANCE_CI_BUNDLE_ATTEST: '1' },
      });
      results['moi-certification-validate'] = { status: 'pass' };
    } catch (err) {
      results['moi-certification-validate'] = {
        status: 'fail',
        message: err instanceof Error ? err.message : String(err),
      };
    }
  } else {
    results['moi-certification-validate'] = {
      status: 'fail',
      message: 'certification requires ledger + security bundle checks pass',
    };
  }
}

const headSha = process.env.GITHUB_SHA || 'local';
const payload = {
  schema: 'moi.governance-ci.bundle.v1',
  head_sha: headSha,
  policy_mode: policyMode,
  event_name: process.env.GITHUB_EVENT_NAME || 'local',
  generated_at: new Date().toISOString(),
  checks: results,
};

const outPath = path.resolve(RESULTS_REL);
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`);

const digest = crypto
  .createHash('sha256')
  .update(JSON.stringify(payload.checks))
  .digest('hex');
process.stdout.write(
  `moi-governance-ci-bundle: wrote ${RESULTS_REL} policy_mode=${policyMode} digest=${digest.slice(0, 12)}…\n`,
);

const failed = Object.entries(results).filter(
  ([, v]) => v.status === 'fail',
);
if (failed.length) {
  for (const [id, v] of failed) {
    console.error(`moi-governance-ci-bundle: ${id} FAIL ${v.message || ''}`);
  }
  process.exit(1);
}