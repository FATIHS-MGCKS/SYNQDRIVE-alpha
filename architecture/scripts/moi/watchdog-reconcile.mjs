#!/usr/bin/env node
/**
 * Minimal MOI watchdog: scan intent store, emit reconcile report (read-only).
 * Does not merge, mutate rulesets, or duplicate Coordinator V1.1 conflict recovery.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import {
  INTENTS_RECORDS_DIR,
  MOI_ROOT,
} from './intent-constants.mjs';
import { effectiveIntentStatus, loadIntentRecord } from './intent-lib.mjs';
import { recoverStaleIntents } from './intent-crash-recovery.mjs';
import { persistIntentToGit } from './intent-git-persist.mjs';
import { integrationPathLabel, resolveOperationalMode } from './mode-lib.mjs';
import { assertMoiRuntimeAllowed } from './moi-runtime-retired-guard.mjs';

function env(name, def = '') {
  return process.env[name] ?? def;
}

function listRecordIds(recordsDir) {
  if (!fs.existsSync(recordsDir)) return [];
  return fs
    .readdirSync(recordsDir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.replace(/\.json$/, ''));
}

function ghPrSnapshot(prNumber) {
  try {
    const out = execSync(
      `gh pr view ${prNumber} --json number,state,mergeable,mergeStateStatus,headRefOid`,
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    );
    return JSON.parse(out);
  } catch {
    return { error: 'gh_unavailable' };
  }
}

function main() {
  assertMoiRuntimeAllowed('watchdog-reconcile');
  const recordsDir = env('MOI_INTENTS_RECORDS_DIR', INTENTS_RECORDS_DIR);
  const eventsDir = env('MOI_INTENTS_EVENTS_DIR', path.join(MOI_ROOT, 'intents/events'));
  const fixtureMode = env('MOI_WATCHDOG_FIXTURE_MODE', '0') === '1';
  const liveGh = env('MOI_WATCHDOG_LIVE_GH', fixtureMode ? '0' : '1') === '1';

  const op = resolveOperationalMode();
  const findings = [];
  const recovery = recoverStaleIntents({ recordsDir, eventsDir, dryRun: false });
  if (env('MOI_WATCHDOG_PERSIST', '0') === '1' && recovery.recovered > 0) {
    for (const action of recovery.actions) {
      persistIntentToGit({ requestId: action.requestId, recordsDir, eventsDir });
    }
  }

  const ids = listRecordIds(recordsDir);

  for (const requestId of ids) {
    let record;
    try {
      record = loadIntentRecord(requestId, recordsDir);
    } catch (e) {
      findings.push({ requestId, severity: 'error', code: 'INVALID_RECORD', detail: String(e) });
      continue;
    }
    const { type } = effectiveIntentStatus(requestId, eventsDir);
    const item = {
      requestId,
      pr_number: record.pr_number,
      pr_head_sha: record.pr_head_sha,
      effective_status: type,
    };

    if (type === 'NEEDS_RECONCILE') {
      findings.push({ ...item, severity: 'action', code: 'NEEDS_RECONCILE' });
    } else if (type === 'INTEGRATION_STARTED') {
      findings.push({ ...item, severity: 'warn', code: 'STALL_INTEGRATION_STARTED' });
    }

    if (liveGh && record.pr_number && type !== 'MERGED' && type !== 'CANCELED') {
      const pr = ghPrSnapshot(record.pr_number);
      item.github = pr;
      if (pr.mergeStateStatus === 'DIRTY' || pr.mergeable === 'CONFLICTING') {
        findings.push({ ...item, severity: 'action', code: 'PR_DIRTY' });
      }
    }
  }

  const report = {
    schema: 'moi.watchdog.reconcile.v1',
    generated_at: new Date().toISOString(),
    operational_mode: op,
    integration_path: integrationPathLabel(),
    cursor_wake_ceiling:
      'Subscriptions/timer wake only during active Cloud Agent turn — not 24/7 autonomous.',
    record_count: ids.length,
    stale_recovery_count: recovery.recovered,
    findings,
  };

  const outDir = env('MOI_WATCHDOG_REPORT_DIR', path.join(MOI_ROOT, 'evidence/attestations/watchdog'));
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, `reconcile-${env('GITHUB_RUN_ID', 'local')}.json`);
  fs.writeFileSync(outFile, `${JSON.stringify(report, null, 2)}\n`);

  console.log(`MOI_WATCHDOG findings=${findings.length} path=${integrationPathLabel()} report=${outFile}`);
  if (findings.some((f) => f.severity === 'error')) {
    process.exitCode = 1;
  }
}

main();