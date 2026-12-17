#!/usr/bin/env node
/**
 * MCE V1.3 — before pushing certification candidate: fetch main + mergeability preflight (read-only).
 */
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { classifyMergeability, suggestRecoveryPaths } from './mce-mergeability.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

function parseArgs(argv) {
  const out = { dryRun: false, head: null, json: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--dry-run') out.dryRun = true;
    else if (argv[i] === '--json') out.json = true;
    else if (argv[i] === '--head' && argv[i + 1]) out.head = argv[++i];
  }
  return out;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.dryRun) {
    execSync('git fetch origin main -q', { cwd: REPO_ROOT, stdio: 'inherit' });
  }
  const head =
    args.head ||
    execSync('git rev-parse HEAD', { cwd: REPO_ROOT, encoding: 'utf8' }).trim();
  const baseSha = execSync('git rev-parse origin/main', {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  }).trim();

  const mergeBase = execSync(`git merge-base ${head} origin/main`, {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  }).trim();
  const mainAdvanced = mergeBase !== baseSha;

  const classification = classifyMergeability({
    repoRoot: REPO_ROOT,
    headSha: head,
    baseSha: 'origin/main',
    githubMergeable: null,
    mainAdvanced,
  });

  const recovery = suggestRecoveryPaths(classification);
  const payload = {
    schema: 'mce.certification.preflight.v1',
    head_sha: head,
    origin_main_sha: baseSha,
    dry_run: args.dryRun,
    classification,
    recovery_hints: recovery,
    certification_head_freeze: 'Do not push cosmetic commits after freeze (Coordinator §18.4)',
  };

  if (args.json) {
    console.log(JSON.stringify(payload, null, 2));
  } else {
    console.log(`[mce-preflight] state=${classification.state} reason=${classification.reason}`);
    if (recovery.length) {
      console.log(`[mce-preflight] recovery hints: ${recovery.join('; ')}`);
    }
  }

  if (classification.state === 'VERIFIED_CONFLICT') {
    process.exit(2);
  }
  if (classification.state === 'UNKNOWN') {
    process.exit(3);
  }
  process.exit(0);
}

const isCli = process.argv[1]?.includes('mce-certification-preflight.mjs');
if (isCli) {
  main();
}