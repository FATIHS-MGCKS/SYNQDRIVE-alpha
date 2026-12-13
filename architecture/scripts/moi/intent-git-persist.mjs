#!/usr/bin/env node
/**
 * Persist trusted merge intents to git on main (durable store).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import {
  INTENTS_EVENTS_DIR,
  INTENTS_RECORDS_DIR,
  TRUSTED_INTENT_WRITERS,
} from './intent-constants.mjs';
import { listIntentEvents, loadIntentRecord } from './intent-lib.mjs';
import { moiGitEnv } from './git-identity.mjs';
import { assertMoiRuntimeAllowed } from './moi-runtime-retired-guard.mjs';

function env(name, def = '') {
  return process.env[name] ?? def;
}

function sha256File(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

export function assertTrustedIntentWriter() {
  const ref = env('GITHUB_REF');
  if (ref && ref !== 'refs/heads/main') {
    throw new Error(`Intent persist only allowed on main (got ${ref})`);
  }
  const actor = env('GITHUB_ACTOR') || env('MOI_TRUSTED_WRITER_LOGIN');
  if (!actor || !TRUSTED_INTENT_WRITERS.has(actor)) {
    throw new Error(`Untrusted intent persist actor: ${actor ?? 'unset'}`);
  }
  return actor;
}

/**
 * @param {string} requestId
 * @param {string} recordsDir
 * @param {string} eventsDir
 * @param {string} repoRoot
 */
export function prepareIntentPersistFiles(requestId, recordsDir, eventsDir, repoRoot) {
  const recordSrc = path.join(recordsDir, `${requestId}.json`);
  if (!fs.existsSync(recordSrc)) {
    throw new Error(`Intent record missing for persist: ${requestId}`);
  }
  loadIntentRecord(requestId, recordsDir);

  const relRecord = path.join(
    'architecture/merge-orchestration-infrastructure/intents/records',
    `${requestId}.json`,
  );
  const absRecord = path.join(repoRoot, relRecord);

  if (fs.existsSync(absRecord)) {
    if (sha256File(absRecord) !== sha256File(recordSrc)) {
      throw new Error(`Intent record tamper detected for ${requestId}`);
    }
  } else {
    fs.mkdirSync(path.dirname(absRecord), { recursive: true });
    fs.copyFileSync(recordSrc, absRecord);
  }

  const eventSrcDir = path.join(eventsDir, requestId);
  if (fs.existsSync(eventSrcDir)) {
    const destEventDir = path.join(
      repoRoot,
      'architecture/merge-orchestration-infrastructure/intents/events',
      requestId,
    );
    fs.mkdirSync(destEventDir, { recursive: true });
    for (const f of fs.readdirSync(eventSrcDir).filter((x) => x.endsWith('.json'))) {
      const dest = path.join(destEventDir, f);
      if (!fs.existsSync(dest)) {
        fs.copyFileSync(path.join(eventSrcDir, f), dest);
      }
    }
  }

  return relRecord;
}

/**
 * @param {{
 *   requestId: string;
 *   recordsDir?: string;
 *   eventsDir?: string;
 *   repoRoot?: string;
 *   push?: boolean;
 * }} opts
 */
export function persistIntentToGit(opts) {
  assertTrustedIntentWriter();
  const requestId = opts.requestId;
  const recordsDir = opts.recordsDir ?? INTENTS_RECORDS_DIR;
  const eventsDir = opts.eventsDir ?? INTENTS_EVENTS_DIR;
  const repoRoot = opts.repoRoot ?? process.cwd();
  const push = opts.push !== false;

  prepareIntentPersistFiles(requestId, recordsDir, eventsDir, repoRoot);

  const gitEnv = moiGitEnv();
  const status = execSync(
    'git status --porcelain -- architecture/merge-orchestration-infrastructure/intents/',
    { cwd: repoRoot, encoding: 'utf8', env: gitEnv },
  ).trim();

  if (!status) {
    console.log(`moi-intent-git-persist: NOOP request_id=${requestId} (already persisted)`);
    listIntentEvents(
      requestId,
      path.join(repoRoot, 'architecture/merge-orchestration-infrastructure/intents/events'),
    );
    return { pushed: false, noop: true };
  }

  execSync('git add architecture/merge-orchestration-infrastructure/intents/', {
    cwd: repoRoot,
    stdio: 'pipe',
    env: gitEnv,
  });
  execSync(`git commit -m "moi: persist intent ${requestId}"`, {
    cwd: repoRoot,
    stdio: 'pipe',
    env: gitEnv,
  });

  if (push) {
    execSync('git pull --rebase origin main', {
      cwd: repoRoot,
      stdio: 'inherit',
      env: gitEnv,
    });
    execSync('git push origin HEAD:main', {
      cwd: repoRoot,
      stdio: 'inherit',
      env: gitEnv,
    });
  }

  console.log(`moi-intent-git-persist: OK request_id=${requestId}`);
  return { pushed: push, noop: false };
}

function main() {
  assertMoiRuntimeAllowed('intent-git-persist');
  const requestId = env('MOI_REQUEST_ID');
  if (!requestId) throw new Error('MOI_REQUEST_ID required');
  persistIntentToGit({
    requestId,
    push: env('MOI_INTENT_PERSIST_PUSH', '1') !== '0',
  });
}

const isDirect = process.argv[1]?.endsWith('intent-git-persist.mjs');
if (isDirect) {
  try {
    main();
  } catch (e) {
    console.error(e.message || e);
    process.exit(1);
  }
}