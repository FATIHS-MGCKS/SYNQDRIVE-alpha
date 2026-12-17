#!/usr/bin/env node
/**
 * Three-way structured merge for package.json (MCE P3).
 * Fails closed on conflicting semantic keys.
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  hasUnmergedStages,
  readPackageJsonFromIndexStages,
} from './mce-git-conflict-stages.mjs';

const MERGE_OBJECTS = ['scripts', 'dependencies', 'devDependencies'];

/** @typedef {'scripts'|'dependencies'|'devDependencies'} MergeObjectKey */

/**
 * @param {Record<string, unknown>} base
 * @param {Record<string, unknown>} ours
 * @param {Record<string, unknown>} theirs
 */
export function mergePackageJsonObjects(base, ours, theirs) {
  const out = structuredClone(ours);
  const keys = new Set([
    ...Object.keys(base),
    ...Object.keys(ours),
    ...Object.keys(theirs),
  ]);

  for (const key of keys) {
    if (MERGE_OBJECTS.includes(key)) {
      out[key] = mergeFlatObject(
        /** @type {Record<string, string>} */ (base[key] ?? {}),
        /** @type {Record<string, string>} */ (ours[key] ?? {}),
        /** @type {Record<string, string>} */ (theirs[key] ?? {}),
        key,
      );
      continue;
    }
    const b = key in base ? base[key] : undefined;
    const o = key in ours ? ours[key] : undefined;
    const t = key in theirs ? theirs[key] : undefined;

    const oursDeleted = key in base && !(key in ours);
    const theirsDeleted = key in base && !(key in theirs);
    if (oursDeleted && !theirsDeleted && !deepEqual(t, b)) {
      throw new Error(`delete vs modify top-level key ${key} (ours removed, theirs changed)`);
    }
    if (theirsDeleted && !oursDeleted && !deepEqual(o, b)) {
      throw new Error(`delete vs modify top-level key ${key} (theirs removed, ours changed)`);
    }
    if (oursDeleted && theirsDeleted) {
      delete out[key];
      continue;
    }

    if (deepEqual(o, t) || deepEqual(o, b)) {
      out[key] = t ?? o ?? b;
      continue;
    }
    if (deepEqual(t, b)) {
      out[key] = o;
      continue;
    }
    if (deepEqual(o, b)) {
      out[key] = t;
      continue;
    }
    throw new Error(`conflicting top-level key ${key}`);
  }

  const mergedDeps = new Set([
    ...Object.keys(/** @type {object} */ (base.dependencies ?? {})),
    ...Object.keys(/** @type {object} */ (out.dependencies ?? {})),
    ...Object.keys(/** @type {object} */ (theirs.dependencies ?? {})),
  ]);
  for (const dep of mergedDeps) {
    const inOut = out.dependencies?.[dep];
    const inTheirs = theirs.dependencies?.[dep];
    const inBase = base.dependencies?.[dep];
    if (inOut === undefined && (inTheirs ?? inBase)) {
      throw new Error(`dependency integrity: would drop ${dep}`);
    }
  }
  return out;
}

/**
 * @param {Record<string, string>} base
 * @param {Record<string, string>} ours
 * @param {Record<string, string>} theirs
 * @param {string} label
 */
function mergeFlatObject(base, ours, theirs, label) {
  const out = { ...ours };
  const keys = new Set([
    ...Object.keys(base),
    ...Object.keys(ours),
    ...Object.keys(theirs),
  ]);
  for (const k of keys) {
    const b = base[k];
    const o = ours[k];
    const t = theirs[k];
    const oursDeleted = k in base && !(k in ours);
    const theirsDeleted = k in base && !(k in theirs);
    if (oursDeleted && !theirsDeleted && t !== b) {
      throw new Error(`conflicting ${label} key ${k}: delete vs modify`);
    }
    if (theirsDeleted && !oursDeleted && o !== b) {
      throw new Error(`conflicting ${label} key ${k}: delete vs modify`);
    }
    if (o === undefined && t !== undefined) {
      out[k] = t;
      continue;
    }
    if (o !== undefined && t === undefined) {
      continue;
    }
    if (o === t || o === b) {
      out[k] = t ?? o;
      continue;
    }
    if (t === b) {
      continue;
    }
    throw new Error(`conflicting ${label} key ${k}: ours=${o} theirs=${t}`);
  }
  return out;
}

function deepEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

const isCli =
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

/**
 * @param {string} repoRoot
 * @param {string} relPath
 * @param {string} [baseSha] merge-base or explicit base ref for file
 */
export function mergePackageJsonFromGit(repoRoot, relPath, baseSha) {
  let base;
  let ours;
  let theirs;
  if (hasUnmergedStages(repoRoot, relPath)) {
    ({ base, ours, theirs } = readPackageJsonFromIndexStages(repoRoot, relPath));
  } else {
    const mb =
      baseSha ||
      execSync('git merge-base HEAD origin/main', { cwd: repoRoot, encoding: 'utf8' }).trim();
    base = JSON.parse(
      execSync(`git show ${mb}:${relPath}`, { cwd: repoRoot, encoding: 'utf8' }),
    );
    ours = JSON.parse(fs.readFileSync(path.join(repoRoot, relPath), 'utf8'));
    theirs = JSON.parse(
      execSync(`git show origin/main:${relPath}`, { cwd: repoRoot, encoding: 'utf8' }),
    );
  }
  return mergePackageJsonObjects(base, ours, theirs);
}

if (isCli) {
  const args = process.argv.slice(2);
  if (args[0] === '--from-index') {
    const rel = args[1];
    const outPath = args[2];
    if (!rel) {
      console.error('usage: mce-package-json-merge.mjs --from-index <repo-relative-path> [out]');
      process.exit(1);
    }
    const merged = mergePackageJsonFromGit(REPO_ROOT, rel);
    const text = `${JSON.stringify(merged, null, 2)}\n`;
    if (outPath) {
      fs.writeFileSync(outPath, text);
    } else {
      process.stdout.write(text);
    }
    process.exit(0);
  }

  const [basePath, oursPath, theirsPath, outPath] = args;
  if (!basePath || !oursPath || !theirsPath) {
    console.error(
      'usage: mce-package-json-merge.mjs <base> <ours> <theirs> [out]\n       mce-package-json-merge.mjs --from-index <path> [out]',
    );
    process.exit(1);
  }
  const base = JSON.parse(fs.readFileSync(basePath, 'utf8'));
  const ours = JSON.parse(fs.readFileSync(oursPath, 'utf8'));
  const theirs = JSON.parse(fs.readFileSync(theirsPath, 'utf8'));
  const merged = mergePackageJsonObjects(base, ours, theirs);
  const text = `${JSON.stringify(merged, null, 2)}\n`;
  if (outPath) {
    fs.writeFileSync(outPath, text);
  } else {
    process.stdout.write(text);
  }
}