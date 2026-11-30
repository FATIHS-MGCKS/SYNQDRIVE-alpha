#!/usr/bin/env node
/**
 * Validates structured Jest JSON evidence from usr-p3b2-postgres-gate.sh (fail closed).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function loadSuiteManifest(
  manifestPath = path.join(__dirname, 'usr-p3b2-gate-suite-manifest.json'),
) {
  const raw = fs.readFileSync(manifestPath, 'utf8');
  return JSON.parse(raw);
}

function fail(msg) {
  const err = new Error(msg);
  err.code = 'GATE_EVIDENCE_FAIL';
  throw err;
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    fail(`malformed JSON: ${file}: ${e.message}`);
  }
}

const KNOWN_ASSERTION_STATUSES = new Set(['passed', 'failed', 'pending', 'skipped', 'todo']);

function aggregateJestReport(report) {
  if (!report || typeof report !== 'object') fail('report must be object');
  const results = report.testResults;
  if (!Array.isArray(results) || results.length === 0) fail('testResults missing or empty');
  let executed = 0;
  let passed = 0;
  let failed = 0;
  let pending = 0;
  let skipped = 0;
  let todo = 0;
  let specPaths = [];
  for (const tr of results) {
    if (tr.name) specPaths.push(String(tr.name));
    const assertionResults = tr.assertionResults ?? [];
    if (assertionResults.length > 0) {
      for (const ar of assertionResults) {
        const status = ar.status;
        if (status == null || !KNOWN_ASSERTION_STATUSES.has(String(status))) {
          fail(`unknown assertion status: ${status}`);
        }
        if (ar.status === 'pending') pending += 1;
        else if (ar.status === 'skipped') skipped += 1;
        else if (ar.status === 'todo') todo += 1;
        else if (ar.status === 'passed') passed += 1;
        else if (ar.status === 'failed') failed += 1;
        if (ar.status !== 'pending' && ar.status !== 'todo') executed += 1;
      }
    } else {
      const passN = Number(tr.numPassingTests ?? 0);
      const failN = Number(tr.numFailingTests ?? 0);
      const pendN = Number(tr.numPendingTests ?? 0);
      const todoN = Number(tr.numTodoTests ?? 0);
      passed += passN;
      failed += failN;
      pending += pendN;
      todo += todoN;
      executed += passN + failN;
    }
  }
  return { executed, passed, failed, pending, skipped, todo, specPaths };
}

function validateSuiteReport(suite, reportPath, runId) {
  if (!fs.existsSync(reportPath)) fail(`missing suite report: ${suite.id}`);
  const report = readJson(reportPath);
  if (report.runId == null || String(report.runId).trim() === '') {
    fail(`missing runId on ${suite.id}`);
  }
  if (String(report.runId) !== String(runId)) {
    fail(`stale runId on ${suite.id}`);
  }
  const agg = aggregateJestReport(report);
  if (agg.executed === 0) fail(`zero executed tests for ${suite.id}`);
  if (agg.passed === 0) fail(`zero passed tests for ${suite.id}`);
  if (agg.failed > 0) fail(`failed tests in ${suite.id}`);
  if (agg.skipped > 0) fail(`skipped mandatory tests in ${suite.id}`);
  if (agg.pending > 0) fail(`pending mandatory tests in ${suite.id}`);
  if (agg.todo > 0) fail(`todo mandatory tests in ${suite.id}`);
  const sum = agg.passed + agg.failed + agg.pending + agg.skipped + agg.todo;
  if (sum < agg.executed) fail(`invalid test counter aggregation for ${suite.id}`);
  const identity = agg.specPaths.find((p) => p.includes(suite.specSuffix));
  if (!identity) fail(`suite identity mismatch for ${suite.id}: expected ${suite.specSuffix}`);
  return agg;
}

export function validateGateEvidence({
  manifestDir,
  suiteManifest,
  runId,
  testedCodeSha,
  gateLogText,
}) {
  const metaPath = path.join(manifestDir, 'run-meta.json');
  if (!fs.existsSync(metaPath)) fail('missing run-meta.json');
  const meta = readJson(metaPath);
  if (String(meta.runId) !== String(runId)) fail('run-meta runId mismatch');
  if (meta.testedCodeSha && testedCodeSha && meta.testedCodeSha !== testedCodeSha) {
    fail('testedCodeSha mismatch vs run-meta');
  }

  const gateLogPath = path.join(manifestDir, 'gate.log');
  if (!fs.existsSync(gateLogPath)) fail('missing gate.log');
  const resolvedGateLog =
    gateLogText != null && gateLogText !== ''
      ? gateLogText
      : fs.readFileSync(gateLogPath, 'utf8');
  if (!resolvedGateLog.trim()) fail('empty gate.log');

  const expected = suiteManifest.suites.length;
  let executedSuites = 0;
  let passedSuites = 0;
  let totalExecuted = 0;
  let totalPassed = 0;
  let totalFailed = 0;
  let totalSkipped = 0;

  for (const suite of suiteManifest.suites) {
    const reportPath = path.join(manifestDir, `${suite.id}.json`);
    const exitPath = path.join(manifestDir, `${suite.id}.exit`);
    if (!fs.existsSync(exitPath)) fail(`missing exit file for ${suite.id}`);
    const exitRaw = fs.readFileSync(exitPath, 'utf8').trim();
    if (exitRaw === '') fail(`empty exit file for ${suite.id}`);
    const exitCode = Number(exitRaw);
    if (!Number.isFinite(exitCode)) fail(`invalid exit file for ${suite.id}`);
    if (exitCode !== 0) fail(`nonzero jest exit for ${suite.id}: ${exitCode}`);
    const agg = validateSuiteReport(suite, reportPath, runId);
    executedSuites += 1;
    passedSuites += 1;
    totalExecuted += agg.executed;
    totalPassed += agg.passed;
    totalFailed += agg.failed;
    totalSkipped += agg.skipped;
    if (suite.logMarker && !resolvedGateLog.includes(suite.logMarker)) {
      fail(`gate log missing marker for ${suite.id}`);
    }
  }

  if (!resolvedGateLog.includes('MANIFEST_NEGATIVE_REGRESSIONS=PASS')) {
    fail('gate log missing negative harness MANIFEST_NEGATIVE_REGRESSIONS=PASS');
  }

  if (executedSuites !== expected) fail(`suite count mismatch`);
  if (totalPassed === 0) fail('aggregate passed test count is zero');

  return {
    TESTED_CODE_SHA: testedCodeSha ?? meta.testedCodeSha ?? 'unknown',
    EXPECTED_SUITE_COUNT: expected,
    EXECUTED_SUITE_COUNT: executedSuites,
    PASSED_SUITE_COUNT: passedSuites,
    TOTAL_EXECUTED_TESTS: totalExecuted,
    TOTAL_PASSED_TESTS: totalPassed,
    TOTAL_FAILED_TESTS: totalFailed,
    TOTAL_SKIPPED_REQUIRED_TESTS: totalSkipped,
    MANIFEST_VERIFIED: 'YES',
    REQUIRED_SKIP_VETO: totalSkipped === 0 ? 'PASS' : 'FAIL',
    GATE_EXIT_CODE: 0,
  };
}

if (process.argv[1] && process.argv[1].endsWith('usr-p3b2-postgres-gate-evidence.mjs')) {
  const args = process.argv.slice(2);
  const manifestDirIdx = args.indexOf('--manifest-dir');
  if (manifestDirIdx < 0) {
    console.error('Usage: node usr-p3b2-postgres-gate-evidence.mjs --manifest-dir <dir>');
    process.exit(2);
  }
  const manifestDir = args[manifestDirIdx + 1];
  const meta = readJson(path.join(manifestDir, 'run-meta.json'));
  const suiteManifest = loadSuiteManifest();
  const gateLogPath = path.join(manifestDir, 'gate.log');
  const gateLogText = fs.existsSync(gateLogPath) ? fs.readFileSync(gateLogPath, 'utf8') : '';
  try {
    const summary = validateGateEvidence({
      manifestDir,
      suiteManifest,
      runId: meta.runId,
      testedCodeSha: meta.testedCodeSha,
      gateLogText,
    });
    for (const [k, v] of Object.entries(summary)) {
      console.log(`${k}=${v}`);
    }
    process.exit(0);
  } catch (e) {
    console.error(String(e.message ?? e));
    console.log('MANIFEST_VERIFIED=NO');
    console.log('GATE_EXIT_CODE=1');
    process.exit(1);
  }
}