#!/usr/bin/env node
/**
 * Coordinator governance document validator + review-integrity regression scenarios.
 * Dependency-free: Node.js standard library only.
 *
 * Usage:
 *   node architecture/scripts/coordinator/validate-coordinator-governance.mjs [--repo-root PATH]
 *   node architecture/scripts/coordinator/validate-coordinator-governance.mjs --regression
 *   node architecture/scripts/coordinator/validate-coordinator-governance.mjs --self-test
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const SHA40 = /^[0-9a-f]{40}$/i;

function findRepoRoot(startDir) {
  let dir = path.resolve(startDir);
  while (true) {
    const agents = path.join(dir, 'AGENTS.md');
    const coordinator = path.join(dir, 'architecture', 'CURSOR_PROJECTS_COORDINATOR.md');
    if (fs.existsSync(agents) && fs.existsSync(coordinator)) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  throw new Error('Could not locate repository root');
}

function resolveRepoRoot() {
  const idx = process.argv.indexOf('--repo-root');
  if (idx !== -1 && process.argv[idx + 1]) {
    return path.resolve(process.argv[idx + 1]);
  }
  return findRepoRoot(__dirname);
}

function fail(errors) {
  for (const e of errors) console.error(`ERROR: ${e}`);
  process.exit(1);
}

function assertReviewAttestation(artifact, currentPrHeadSha) {
  const errors = [];
  const head = artifact.reviewed_head_sha;
  if (!head || !SHA40.test(head)) {
    errors.push('reviewed_head_sha missing or not 40-char hex');
  }
  if (!artifact.reviewer_agent_id) {
    errors.push('reviewer_agent_id missing');
  }
  if (!artifact.reviewer_model) {
    errors.push('reviewer_model missing');
  }
  if (!['PASS', 'HOLD', 'FAIL'].includes(artifact.verdict)) {
    errors.push('verdict must be PASS|HOLD|FAIL');
  }
  const blockingOpen =
    Array.isArray(artifact.blocking_findings) &&
    artifact.blocking_findings.some(
      (f) =>
        f &&
        String(f.severity || '').toUpperCase() === 'BLOCKING' &&
        String(f.status || 'OPEN').toUpperCase() !== 'CLOSED',
    );
  if (artifact.verdict === 'PASS' && blockingOpen) {
    errors.push('PASS invalid with open BLOCKING findings');
  }
  if (artifact.independence_attestation !== true) {
    errors.push('independence_attestation must be true');
  }
  let stale = false;
  if (currentPrHeadSha && head && SHA40.test(head) && head.toLowerCase() !== currentPrHeadSha.toLowerCase()) {
    stale = true;
    errors.push('reviewed_head_sha does not match current PR HEAD (stale review)');
  }
  return { valid: errors.length === 0, errors, stale };
}

function validateCoordinatorDoc(repoRoot) {
  const errors = [];
  const docPath = path.join(repoRoot, 'architecture', 'CURSOR_PROJECTS_COORDINATOR.md');
  const agentsPath = path.join(repoRoot, 'AGENTS.md');
  const doc = fs.readFileSync(docPath, 'utf8');
  const agents = fs.readFileSync(agentsPath, 'utf8');

  if (!doc.includes('**Amendment V1.3 (model policy):** `ACTIVE`')) {
    errors.push('V1.3 header must be ACTIVE (reconcile #2802 closeout)');
  }
  if (!doc.includes('d5d41be8e0dd286a4b660c3eae0b92d3449f1434')) {
    errors.push('§15.4 must cite V1.3 merge SHA d5d41be8…');
  }
  if (doc.includes('Amendment V1.3 (model policy):** `PROPOSED`')) {
    errors.push('Stale V1.3 PROPOSED header must be removed');
  }
  if (!doc.includes('## 30. Independent review evidence integrity')) {
    errors.push('Missing §30 (V1.4 review integrity)');
  }
  if (!doc.includes('## 31. Unit scope and mandatory same-PR companions')) {
    errors.push('Missing §31 (V1.5 scope companions)');
  }
  if (!doc.includes('companion_scope_globs')) {
    errors.push('§31 must document companion_scope_globs');
  }
  if (!agents.includes('V1.4 (review integrity)')) {
    errors.push('AGENTS.md must reference V1.4 review integrity');
  }
  if (!agents.includes('V1.5 (scope companion handling)')) {
    errors.push('AGENTS.md must reference V1.5 scope companions');
  }

  return errors;
}

function runRegression(repoRoot) {
  const scenariosPath = path.join(__dirname, 'governance-regression-scenarios.json');
  const data = JSON.parse(fs.readFileSync(scenariosPath, 'utf8'));
  const failures = [];
  for (const scenario of data.scenarios) {
    const result = assertReviewAttestation(scenario.artifact, scenario.current_pr_head_sha);
  const expectValid = scenario.expect_valid === true;
    const expectStale = scenario.expect_stale === true;
    if (result.valid !== expectValid) {
      failures.push(
        `${scenario.id}: expected valid=${expectValid} got valid=${result.valid} (${scenario.reason})`,
      );
    }
    if (expectStale && !result.stale) {
      failures.push(`${scenario.id}: expected stale HEAD detection (${scenario.reason})`);
    }
  }
  return failures;
}

function runSelfTest() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cg-gov-'));
  const coord = path.join(tmp, 'architecture', 'CURSOR_PROJECTS_COORDINATOR.md');
  const agents = path.join(tmp, 'AGENTS.md');
  fs.mkdirSync(path.dirname(coord), { recursive: true });
  fs.writeFileSync(
    coord,
    [
      '**Amendment V1.3 (model policy):** `ACTIVE` d5d41be8e0dd286a4b660c3eae0b92d3449f1434',
      '## 30. Independent review evidence integrity',
      '## 31. Unit scope and mandatory same-PR companions',
      'companion_scope_globs',
    ].join('\n'),
  );
  fs.writeFileSync(agents, 'V1.4 (review integrity)\nV1.5 (scope companion handling)\n');
  const docErrors = validateCoordinatorDoc(tmp);
  if (docErrors.length > 0) {
    fail(docErrors.map((e) => `self-test doc: ${e}`));
  }
  const regressionFailures = runRegression(tmp);
  if (regressionFailures.length > 0) {
    fail(regressionFailures);
  }
  console.log('validate-coordinator-governance: self-test OK');
}

function main() {
  if (process.argv.includes('--self-test')) {
    runSelfTest();
    return;
  }

  const repoRoot = resolveRepoRoot();
  const docErrors = validateCoordinatorDoc(repoRoot);
  if (docErrors.length > 0) {
    fail(docErrors);
  }

  if (process.argv.includes('--regression')) {
    const regressionFailures = runRegression(repoRoot);
    if (regressionFailures.length > 0) {
      fail(regressionFailures);
    }
    console.log(
      `validate-coordinator-governance: document OK; ${JSON.parse(fs.readFileSync(path.join(__dirname, 'governance-regression-scenarios.json'), 'utf8')).scenarios.length} regression scenarios OK`,
    );
    return;
  }

  console.log('validate-coordinator-governance: document OK');
}

main();