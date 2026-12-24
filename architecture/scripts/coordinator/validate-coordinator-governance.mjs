#!/usr/bin/env node
/**
 * Coordinator governance document validator + CG-V1.4 review-integrity regression.
 * Dependency-free: Node.js standard library only.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { classifyChangeSet, classifyPath } from './scope-classification.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const SHA40 = /^[0-9a-f]{40}$/i;
const AGENT_ID =
  /^(bc-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|HUMAN_OWNER|SAME_AS_IMPLEMENTER)$/i;
const VERDICTS = new Set(['PASS', 'HOLD', 'FAIL']);
const KNOWN_MODEL_PREFIXES = [
  'cursor-grok-4.7',
  'cursor-grok-4.6',
  'composer-2.5',
  'claude-',
  'gpt-',
  'gemini-',
  'HUMAN_OWNER',
];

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

function normalizeId(id) {
  if (id == null || id === '') return null;
  const s = String(id).trim();
  if (s.toUpperCase() === 'N/A') return null;
  return s;
}

function isKnownModel(model) {
  if (!model) return false;
  const m = String(model).trim();
  if (m === 'HUMAN_OWNER') return true;
  if (m === 'UNKNOWN') return false;
  return KNOWN_MODEL_PREFIXES.some((p) => m.startsWith(p));
}

function validateBlockingFindingsShape(blockingFindings) {
  const errors = [];
  if (blockingFindings === undefined || blockingFindings === null) {
    errors.push('blocking_findings missing');
    return { ok: false, errors, openBlocking: false };
  }
  if (!Array.isArray(blockingFindings)) {
    errors.push('blocking_findings must be an array');
    return { ok: false, errors, openBlocking: false };
  }
  for (let i = 0; i < blockingFindings.length; i++) {
    const f = blockingFindings[i];
    if (!f || typeof f !== 'object') {
      errors.push(`blocking_findings[${i}] must be an object`);
      continue;
    }
    if (!f.id) errors.push(`blocking_findings[${i}].id missing`);
    if (!f.severity) errors.push(`blocking_findings[${i}].severity missing`);
    if (!f.status) errors.push(`blocking_findings[${i}].status missing`);
  }
  const openBlocking = blockingFindings.some(
    (f) =>
      f &&
      String(f.severity || '').toUpperCase() === 'BLOCKING' &&
      !['CLOSED', 'WAIVED'].includes(String(f.status || '').toUpperCase()),
  );
  return { ok: errors.length === 0, errors, openBlocking };
}

/**
 * @returns {{ state: 'VALID'|'INVALID'|'UNKNOWN'|'REVIEW_REQUIRED', reasons: string[], stale: boolean }}
 */
function classifyReviewArtifact(artifact, currentPrHeadSha) {
  const reasons = [];
  let stale = false;

  if (!artifact || typeof artifact !== 'object') {
    return { state: 'INVALID', reasons: ['artifact not an object'], stale };
  }

  const head = artifact.reviewed_head_sha;
  const implementer = normalizeId(artifact.implementer_agent_id);
  const remediation = normalizeId(artifact.remediation_agent_id);
  const reviewer = normalizeId(artifact.reviewer_agent_id);
  const model = artifact.reviewer_model ? String(artifact.reviewer_model).trim() : null;
  const verdict = artifact.verdict ? String(artifact.verdict).toUpperCase() : null;

  if (!head) reasons.push('reviewed_head_sha missing');
  else if (!SHA40.test(head)) reasons.push('reviewed_head_sha not 40-char hex');
  if (!reviewer) reasons.push('reviewer_agent_id missing or N/A');
  if (!model) reasons.push('reviewer_model missing');
  if (!verdict || !VERDICTS.has(verdict)) reasons.push('verdict must be PASS|HOLD|FAIL');

  const bf = validateBlockingFindingsShape(artifact.blocking_findings);
  reasons.push(...bf.errors);

  if (artifact.independence_attestation !== true) {
    reasons.push('independence_attestation must be true');
  }

  if (verdict === 'PASS' && bf.openBlocking) {
    reasons.push('PASS invalid with open BLOCKING findings');
  }

  if (implementer && reviewer && implementer.toLowerCase() === reviewer.toLowerCase()) {
    reasons.push('reviewer_agent_id must differ from implementer_agent_id (self-review)');
  }
  if (
    remediation &&
    remediation.toUpperCase() !== 'SAME_AS_IMPLEMENTER' &&
    reviewer &&
    remediation.toLowerCase() === reviewer.toLowerCase()
  ) {
    reasons.push('reviewer_agent_id must differ from remediation_agent_id');
  }

  if (
    artifact.independence_attestation === true &&
    implementer &&
    reviewer &&
    implementer.toLowerCase() === reviewer.toLowerCase()
  ) {
    reasons.push('self-declared independence without distinct reviewer execution');
  }

  if (currentPrHeadSha && head && SHA40.test(head) && head.toLowerCase() !== currentPrHeadSha.toLowerCase()) {
    stale = true;
    reasons.push('reviewed_head_sha does not match current PR HEAD (stale)');
  }

  const missingImplementer = !implementer && verdict === 'PASS';
  if (missingImplementer) reasons.push('implementer_agent_id missing on PASS attestation');

  const modelUnknown = model === 'UNKNOWN' || (model && !isKnownModel(model));

  const invalidNeedles = [
    'PASS invalid',
    'must differ from implementer',
    'must differ from remediation',
    'verdict must',
    'blocking_findings must be an array',
    'not 40-char hex',
    'stale',
    'self-declared independence',
    'independence_attestation must',
  ];
  const reviewNeedles = [
    'missing',
    'N/A',
    'blocking_findings[',
    'authenticity not mechanical',
  ];

  if (modelUnknown) {
    reasons.push('reviewer_model authenticity not mechanical (UNKNOWN or unlisted slug)');
  }

  if (reasons.some((r) => invalidNeedles.some((n) => r.includes(n)))) {
    return { state: 'INVALID', reasons, stale };
  }

  if (reasons.some((r) => reviewNeedles.some((n) => r.includes(n))) || modelUnknown) {
    return { state: 'REVIEW_REQUIRED', reasons, stale };
  }

  if (reasons.length > 0) {
    return { state: 'REVIEW_REQUIRED', reasons, stale };
  }

  return { state: 'VALID', reasons: [], stale };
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
  const requiredSections = [
    '## 30. Independent review evidence integrity',
    '## 31. Scope classification T0 / T1 / T2',
    '## 33. Coordinator operational requirements A–M',
    '## 34. Supervisor playbooks P4 / P5 / P5.1',
    '## 35. Repository vs platform store',
    '## 36. Incident replay index #2900–#2909',
  ];
  for (const sec of requiredSections) {
    if (!doc.includes(sec)) errors.push(`Missing section: ${sec}`);
  }
  if (!doc.includes('IN_SCOPE_PRIMARY') || !doc.includes('SAFE_TECHNICAL_COMPANION')) {
    errors.push('§31 must define T0/T1/T2 exact semantics (IN_SCOPE_PRIMARY / SAFE_TECHNICAL_COMPANION / PROTECTED_OR_FUNCTIONAL_EXPANSION)');
  }
  if (!doc.includes('P4 — stall / recovery')) {
    errors.push('§34 must restore Supervisor P4 stall/recovery meaning');
  }
  if (!doc.includes('companion_scope_globs')) {
    errors.push('§31 must document companion_scope_globs');
  }
  if (!doc.includes('≥22')) {
    errors.push('§30.11 must require ≥22 regression scenarios');
  }
  if (!agents.includes('V1.4 (review integrity)')) {
    errors.push('AGENTS.md must reference V1.4 review integrity');
  }
  if (!agents.includes('V1.5 (scope companion handling)')) {
    errors.push('AGENTS.md must reference V1.5 scope companions');
  }
  if (!agents.includes('IN_SCOPE_PRIMARY') || !agents.includes('SAFE_TECHNICAL_COMPANION')) {
    errors.push('AGENTS.md must reference §31 scope tiers (IN_SCOPE_PRIMARY / SAFE_TECHNICAL_COMPANION / PROTECTED_OR_FUNCTIONAL_EXPANSION)');
  }

  const scenariosPath = path.join(__dirname, 'governance-regression-scenarios.json');
  if (fs.existsSync(scenariosPath)) {
    const count = JSON.parse(fs.readFileSync(scenariosPath, 'utf8')).scenarios.length;
    if (count < 22) errors.push(`governance-regression-scenarios.json must have ≥22 scenarios (found ${count})`);
  }
  const scopePath = path.join(__dirname, 'governance-scope-regression-scenarios.json');
  if (fs.existsSync(scopePath)) {
    const sc = JSON.parse(fs.readFileSync(scopePath, 'utf8')).scenarios.length;
    if (sc < 18) errors.push(`governance-scope-regression-scenarios.json must have SC-01.. (≥18) (found ${sc})`);
  }

  return errors;
}

function loadScopeScenarios() {
  const scopePath = path.join(__dirname, 'governance-scope-regression-scenarios.json');
  return JSON.parse(fs.readFileSync(scopePath, 'utf8'));
}

function runScopeRegression() {
  const data = loadScopeScenarios();
  const results = [];
  const failures = [];

  for (const scenario of data.scenarios) {
    const opts = scenario.diff_evidence ? { diff_evidence: scenario.diff_evidence } : {};
    const { perPath, state } = classifyChangeSet(
      scenario.changed_paths || [],
      scenario.admission || {},
      opts,
    );
    let pass = false;

    if (scenario.expect_set_state) {
      pass = state === scenario.expect_set_state;
    } else if (scenario.expect_path) {
      const row = perPath.find((p) => p.path === scenario.expect_path.path) || classifyPath(scenario.expect_path.path, scenario.admission || {});
      pass =
        row.tier === scenario.expect_path.tier && row.state === scenario.expect_path.state;
    }

    results.push({
      id: scenario.id,
      suite: 'SC',
      expected: scenario.expect_set_state || scenario.expect_path,
      actual: scenario.expect_set_state ? state : perPath,
      pass,
      reason: scenario.reason,
    });

    if (!pass) {
      failures.push(`${scenario.id}: scope mismatch (${scenario.reason}) actual=${JSON.stringify(perPath)}`);
    }
  }
  return { failures, results, count: data.scenarios.length };
}

function loadScenarios() {
  const scenariosPath = path.join(__dirname, 'governance-regression-scenarios.json');
  return JSON.parse(fs.readFileSync(scenariosPath, 'utf8'));
}

function runRegression() {
  const data = loadScenarios();
  const results = [];
  const failures = [];

  for (const scenario of data.scenarios) {
    const classified = classifyReviewArtifact(scenario.artifact, scenario.current_pr_head_sha);
    const expected = scenario.expect_state || (scenario.expect_valid === true ? 'VALID' : 'INVALID');
    const pass = classified.state === expected;
    results.push({
      id: scenario.id,
      suite: 'RI',
      expected,
      actual: classified.state,
      pass,
      reason: scenario.reason,
      detail: classified.reasons,
    });
    if (!pass) {
      failures.push(
        `${scenario.id}: expected state=${expected} got ${classified.state} (${scenario.reason}); detail=${classified.reasons.join('; ')}`,
      );
    }
    if (scenario.expect_stale === true && !classified.stale) {
      failures.push(`${scenario.id}: expected stale HEAD flag (${scenario.reason})`);
    }
  }
  return { failures, results, count: data.scenarios.length, suite: 'RI' };
}

function runSelfTest() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cg-gov-'));
  const coord = path.join(tmp, 'architecture', 'CURSOR_PROJECTS_COORDINATOR.md');
  const agents = path.join(tmp, 'AGENTS.md');
  const scriptDir = path.join(tmp, 'architecture', 'scripts', 'coordinator');
  fs.mkdirSync(scriptDir, { recursive: true });
  fs.copyFileSync(
    path.join(__dirname, 'governance-regression-scenarios.json'),
    path.join(scriptDir, 'governance-regression-scenarios.json'),
  );
  fs.copyFileSync(
    path.join(__dirname, 'governance-scope-regression-scenarios.json'),
    path.join(scriptDir, 'governance-scope-regression-scenarios.json'),
  );
  fs.writeFileSync(
    coord,
    [
      '**Amendment V1.3 (model policy):** `ACTIVE` d5d41be8e0dd286a4b660c3eae0b92d3449f1434',
      '## 30. Independent review evidence integrity',
      '§30.11 Mechanical validation — ≥22 regression scenarios',
      '## 31. Scope classification T0 / T1 / T2',
      'IN_SCOPE_PRIMARY SAFE_TECHNICAL_COMPANION PROTECTED_OR_FUNCTIONAL_EXPANSION',
      'companion_scope_globs',
      '## 33. Coordinator operational requirements A–M',
      '## 34. Supervisor playbooks P4 / P5 / P5.1',
      'P4 — stall / recovery',
      '## 35. Repository vs platform store',
      '## 36. Incident replay index #2900–#2909',
    ].join('\n'),
  );
  fs.writeFileSync(
    agents,
  'V1.4 (review integrity)\nV1.5 (scope companion handling)\nIN_SCOPE_PRIMARY SAFE_TECHNICAL_COMPANION PROTECTED_OR_FUNCTIONAL_EXPANSION\n',
  );

  const origDir = __dirname;
  // validateCoordinatorDoc uses __dirname for scenarios count — self-test copies JSON beside fake repo
  const docErrors = validateCoordinatorDoc(tmp);
  if (docErrors.length > 0) {
    fail(docErrors.map((e) => `self-test doc: ${e}`));
  }
  const { failures: riFail } = runRegression();
  const { failures: scFail } = runScopeRegression();
  if (riFail.length > 0 || scFail.length > 0) {
    fail([...riFail, ...scFail]);
  }
  console.log('validate-coordinator-governance: self-test OK');
}

function printHumanReport(docOk, ri, sc) {
  console.log('=== Coordinator governance validation report ===');
  console.log(`Document invariants: ${docOk ? 'OK' : 'FAIL'}`);
  if (ri) {
    const passed = ri.results.filter((r) => r.pass).length;
    console.log(`RI review-integrity: ${passed}/${ri.count} passed`);
    for (const r of ri.results) {
      const mark = r.pass ? 'PASS' : 'FAIL';
      console.log(`  [${mark}] ${r.id}: expect=${r.expected} actual=${r.actual} — ${r.reason}`);
    }
  }
  if (sc) {
    const passed = sc.results.filter((r) => r.pass).length;
    console.log(`SC scope-tier: ${passed}/${sc.count} passed`);
    for (const r of sc.results) {
      const mark = r.pass ? 'PASS' : 'FAIL';
      console.log(`  [${mark}] ${r.id} — ${r.reason}`);
    }
  }
  console.log('Limitations: offline policy validator; no GitHub HEAD; scope ownership may be REVIEW_REQUIRED.');
}

function printJsonReport(docOk, docErrors, ri, sc) {
  const payload = {
    schema: 'moi.coordinator.governance_validation_report.v1',
    document_ok: docOk,
    document_errors: docErrors,
    review_integrity: ri
      ? {
          total: ri.count,
          passed: ri.results.filter((r) => r.pass).length,
          scenarios: ri.results,
        }
      : null,
    scope_classification: sc
      ? {
          total: sc.count,
          passed: sc.results.filter((r) => r.pass).length,
          scenarios: sc.results,
        }
      : null,
    limitations: [
      'Does not parse full markdown review prose',
      'Does not verify platform agent run metadata offline',
      'Scope tiers: deterministic admission fixtures only',
      'Does not replace Owner merge authorization',
    ],
  };
  console.log(JSON.stringify(payload, null, 2));
}

function main() {
  if (process.argv.includes('--self-test')) {
    runSelfTest();
    return;
  }

  const repoRoot = resolveRepoRoot();
  const docErrors = validateCoordinatorDoc(repoRoot);
  const docOk = docErrors.length === 0;
  const wantReport = process.argv.includes('--report');
  const wantJson = process.argv.includes('--json');
  const wantRegression = process.argv.includes('--regression');

  let ri = null;
  let sc = null;
  if (wantRegression) {
    ri = runRegression();
    sc = runScopeRegression();
    const allFailures = [...ri.failures, ...sc.failures];
    if (allFailures.length > 0) {
      if (wantJson) printJsonReport(docOk, docErrors, ri, sc);
      else if (wantReport) printHumanReport(docOk, ri, sc);
      fail(allFailures);
    }
  }

  if (!docOk) {
    if (wantJson) printJsonReport(false, docErrors, ri, sc);
    else if (wantReport) printHumanReport(false, ri, sc);
    fail(docErrors);
  }

  if (wantJson) {
    printJsonReport(true, [], ri, sc);
  } else if (wantReport) {
    printHumanReport(true, ri, sc);
  } else if (wantRegression) {
    console.log(
      `validate-coordinator-governance: document OK; RI ${ri.count}/24 OK; SC ${sc.count}/18 OK`,
    );
  } else {
    console.log('validate-coordinator-governance: document OK');
  }
}

main();