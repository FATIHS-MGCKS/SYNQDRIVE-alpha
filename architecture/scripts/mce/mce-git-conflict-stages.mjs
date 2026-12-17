#!/usr/bin/env node
/**
 * Read git index conflict stages for three-way merge (1=base, 2=ours, 3=theirs).
 */
import { execSync } from 'node:child_process';

const STAGE_LABEL = { 1: 'base', 2: 'ours', 3: 'theirs' };

/**
 * @param {string} repoRoot
 * @param {string} relPath repo-relative posix path
 * @param {1|2|3} stage
 */
export function readIndexStage(repoRoot, relPath, stage) {
  if (!STAGE_LABEL[stage]) {
    throw new Error(`invalid stage ${stage}`);
  }
  try {
    return execSync(`git show :${stage}:${relPath}`, {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch {
    return null;
  }
}

/**
 * @param {string} repoRoot
 * @param {string} relPath
 */
export function hasUnmergedStages(repoRoot, relPath) {
  return (
    readIndexStage(repoRoot, relPath, 1) !== null &&
    readIndexStage(repoRoot, relPath, 2) !== null &&
    readIndexStage(repoRoot, relPath, 3) !== null
  );
}

/**
 * @param {string} repoRoot
 * @param {string} relPath
 * @returns {{ base: object, ours: object, theirs: object, source: 'index-stages' }}
 */
export function readPackageJsonFromIndexStages(repoRoot, relPath) {
  const baseRaw = readIndexStage(repoRoot, relPath, 1);
  const oursRaw = readIndexStage(repoRoot, relPath, 2);
  const theirsRaw = readIndexStage(repoRoot, relPath, 3);
  if (!baseRaw || !oursRaw || !theirsRaw) {
    throw new Error(`missing index stages for ${relPath} (need stages 1–3)`);
  }
  return {
    base: JSON.parse(baseRaw),
    ours: JSON.parse(oursRaw),
    theirs: JSON.parse(theirsRaw),
    source: 'index-stages',
  };
}