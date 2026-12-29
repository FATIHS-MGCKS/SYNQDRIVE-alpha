#!/usr/bin/env node
/**
 * Verified per-gate execution evidence helpers (P2B.5).
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import {
  resolveFromRepoRelative,
  resolveStructuredReportAbsolute,
  toRepoRelativePath,
} from './master-dashboard-p2b5-evidence-paths.mjs';
import {
  extractTestExecutions,
  fileMatchesBinding,
  gateIdForBindingFile,
  tallyExecutions,
} from './master-dashboard-p2b5-structured-executions.mjs';
import { validatePngScreenshotFile } from './master-dashboard-p2b5-png-evidence.mjs';

const CONTRACT_PATH = path.join(
  'architecture',
  'platform-admin',
  'evidence',
  'MASTER_DASHBOARD_P2B5_INTEGRATED_CERTIFICATION_CONTRACT.json',
);

export const STRUCTURED_COUNT_KINDS = new Set(['jest-json', 'vitest-json', 'playwright-json']);

/** Job slugs that upload mandatory gate evidence in master-dashboard-certification.yml */
export const P2B5_EVIDENCE_UPLOAD_JOB_SLUGS = [
  'execution-authority',
  'typecheck',
  'backend-certification',
  'frontend-certification',
  'playwright-p2a',
  'i18n-authority',
  'production-build',
  'nest-boot-check',
  'release-isolation-proof',
  'module-registry',
];

const PARTIAL_RERUN_OPERATOR_GUIDANCE =
  'Re-run all jobs in this workflow or start a fresh workflow run; partial re-runs do not reproduce skipped job evidence for the current attempt.';

export function buildP2b5EvidenceArtifactName(jobSlug, runId, runAttempt) {
  return `p2b5-evidence-job-${jobSlug}-run-${runId}-attempt-${runAttempt}`;
}

export function buildP2b5EvidenceDownloadPattern(runId, runAttempt) {
  return `p2b5-evidence-job-*-run-${runId}-attempt-${runAttempt}`;
}

export function expectedCiRunIdentity(runId = process.env.GITHUB_RUN_ID, runAttempt = process.env.GITHUB_RUN_ATTEMPT) {
  if (runId == null || runAttempt == null || runId === '' || runAttempt === '') {
    return null;
  }
  return `${runId}:${runAttempt}`;
}

export function assertGateRecordProvenance(record, gateId, { sourcePath, enforceCiContext = process.env.GITHUB_ACTIONS === 'true' } = {}) {
  if (!record || typeof record !== 'object') {
    throw new Error(`evidence_malformed_gate_record:${gateId}:${sourcePath ?? 'unknown'}`);
  }
  if (!record.gateId) {
    throw new Error(`evidence_malformed_missing_gate_id:${sourcePath ?? 'unknown'}`);
  }
  if (record.gateId !== gateId) {
    throw new Error(`evidence_malformed_gate_id_mismatch:${record.gateId}!=${gateId}:${sourcePath ?? 'unknown'}`);
  }
  if (!enforceCiContext) {
    return;
  }
  const expected = expectedCiRunIdentity();
  if (!expected) {
    throw new Error('evidence_missing_github_run_context');
  }
  if (record.ciRunId == null || record.ciRunAttempt == null || !record.ciRunIdentity) {
    throw new Error(`evidence_missing_execution_identity:${gateId}`);
  }
  if (String(record.ciRunId) !== String(process.env.GITHUB_RUN_ID)) {
    throw new Error(`evidence_ci_run_id_mismatch:${gateId}:${record.ciRunId}!=${process.env.GITHUB_RUN_ID}`);
  }
  if (record.ciRunIdentity !== expected) {
    throw new Error(`evidence_ci_run_identity_mismatch:${gateId}:${record.ciRunIdentity}!=${expected}`);
  }
}

/** Gates that do not emit jest/vitest/playwright test inventories (shell validate / boot). */
export const GATES_WITHOUT_STRUCTURED_TEST_COUNTS = new Set([
  'GATE_EXECUTION_AUTHORITY',
  'GATE_MODULE_REGISTRY',
  'GATE_TYPECHECK',
  'GATE_PRODUCTION_BUILD',
  'GATE_NEST_BOOT',
  'GATE_RELEASE_ISOLATION',
  'GATE_I18N_AUTHORITY',
]);

export function gitHeadSha(repoRoot) {
  const r = spawnSync('git', ['-C', repoRoot, 'rev-parse', 'HEAD'], { encoding: 'utf8' });
  return (r.stdout ?? '').trim() || 'unknown';
}

export function parseJestJsonReport(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return null;
  const base = path.basename(filePath);
  if (base.endsWith('.vitest.json') || base.endsWith('.playwright.json')) return null;
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  if (data.numTotalTests == null) return null;
  return {
    kind: 'jest-json',
    failed: Number(data.numFailedTests ?? 0),
    passed: Number(data.numPassedTests ?? 0),
    skipped: Number(data.numPendingTests ?? 0) + Number(data.numTodoTests ?? 0),
    total: Number(data.numTotalTests ?? 0),
    success: data.success === true,
  };
}

export function parseVitestJsonReport(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return null;
  if (!String(filePath).endsWith('.vitest.json')) return null;
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  if (data.numTotalTests == null) return null;
  const failed = Number(data.numFailedTests ?? 0);
  const passed = Number(data.numPassedTests ?? 0);
  const skipped = Number(data.numSkippedTests ?? 0);
  const total = Number(data.numTotalTests ?? passed + failed + skipped);
  return { kind: 'vitest-json', failed, passed, skipped, total, success: failed === 0 };
}

export function parseStructuredReportFile(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return null;
  const base = path.basename(filePath);
  if (base.endsWith('.vitest.json')) return parseVitestJsonReport(filePath);
  if (base.endsWith('.playwright.json')) return parsePlaywrightJsonReport(filePath);
  if (base.endsWith('.jest.json') || base.endsWith('.structured.json')) return parseJestJsonReport(filePath);
  const playwright = parsePlaywrightJsonReport(filePath);
  if (playwright) return playwright;
  const vitest = parseVitestJsonReport(filePath);
  if (vitest) return vitest;
  return parseJestJsonReport(filePath);
}

export function parsePlaywrightJsonReport(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return null;
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  if (data.numTotalTests != null) return null;
  const suites = data.suites;
  if (!Array.isArray(suites)) return null;
  let passed = 0;
  let failed = 0;
  let skipped = 0;
  const walk = (nodes) => {
    for (const s of nodes) {
      for (const spec of s.specs ?? []) {
        for (const t of spec.tests ?? []) {
          const st = t.results?.[0]?.status;
          if (st === 'passed') passed += 1;
          else if (st === 'skipped') skipped += 1;
          else failed += 1;
        }
      }
      walk(s.suites ?? []);
    }
  };
  walk(suites);
  const total = passed + failed + skipped;
  return { kind: 'playwright-json', passed, failed, skipped, total, success: failed === 0 };
}

export function parseTestCounts(stdout, stderr) {
  const blob = `${stdout}\n${stderr}`;
  const tests = blob.match(/Tests:\s+(?:(\d+) failed,\s*)?(?:(\d+) skipped,\s*)?(\d+) passed,\s*(\d+) total/);
  const vitestFilesFailed = blob.match(/Test Files\s+(\d+) failed(?:\s*\|\s*(\d+) passed)?\s*\((\d+)\)/);
  const vitestTests = blob.match(/Tests\s+(\d+) failed(?:\s*\|\s*(\d+) passed)?\s*\((\d+)\)/);
  const vitestPassOnly = blob.match(/Tests\s+(\d+) passed\s*\((\d+)\)/);
  const playwrightList = blob.match(/\n\s*(\d+) passed \([\d.]+[ms]+\)\s*$/m);
  const playwrightInline = blob.match(/(\d+) passed(?: \(([^)]+)\))?/);

  if (tests) {
    return {
      kind: 'jest',
      failed: Number(tests[1] ?? 0),
      skipped: Number(tests[2] ?? 0),
      passed: Number(tests[3] ?? 0),
      total: Number(tests[4] ?? 0),
    };
  }
  if (vitestTests) {
    return {
      kind: 'vitest',
      failed: Number(vitestTests[1] ?? 0),
      passed: Number(vitestTests[2] ?? vitestTests[3] ?? 0),
      total: Number(vitestTests[3] ?? 0),
      skipped: 0,
    };
  }
  if (vitestPassOnly) {
    return {
      kind: 'vitest',
      failed: 0,
      passed: Number(vitestPassOnly[1]),
      total: Number(vitestPassOnly[2]),
      skipped: 0,
    };
  }
  if (vitestFilesFailed) {
    return {
      kind: 'vitest',
      failed: Number(vitestFilesFailed[1] ?? 0),
      passed: Number(vitestFilesFailed[2] ?? 0),
      total: Number(vitestFilesFailed[3] ?? 0),
      skipped: 0,
    };
  }
  if (playwrightList) {
    const n = Number(playwrightList[1]);
    return { kind: 'playwright', passed: n, failed: 0, skipped: 0, total: n };
  }
  if (playwrightInline && (blob.includes('playwright') || blob.includes('desktop-1440'))) {
    const n = Number(playwrightInline[1]);
    return { kind: 'playwright', passed: n, failed: 0, skipped: 0, total: n };
  }
  const suite = blob.match(/Test Suites:\s+(\d+) failed,\s*(\d+) passed,\s*(\d+) total/);
  const suite2 = blob.match(/Test Suites:\s+(\d+) passed,\s*(\d+) total/);
  if (suite2) {
    return { kind: 'jest-suites-only', passed: Number(suite2[1]), total: Number(suite2[2]), failed: 0, skipped: 0 };
  }
  if (suite) {
    return {
      kind: 'jest-suites-only',
      failed: Number(suite[1]),
      passed: Number(suite[2]),
      total: Number(suite[3]),
      skipped: 0,
    };
  }
  return { kind: 'unknown', passed: 0, failed: 0, skipped: 0, total: 0 };
}

export function gateEvidencePath(outDir, gateId) {
  return path.join(outDir, `gate-${gateId}.json`);
}

export function writeGateEvidence(outDir, record) {
  fs.mkdirSync(outDir, { recursive: true });
  const file = gateEvidencePath(outDir, record.gateId);
  fs.writeFileSync(file, `${JSON.stringify(record, null, 2)}\n`);
  return file;
}

export function ingestMergedEvidence(rawRoot, flatOutDir) {
  const absRaw = path.resolve(rawRoot);
  const absOut = path.resolve(flatOutDir);
  fs.mkdirSync(absOut, { recursive: true });
  const gateRecordsById = new Map();
  const gateSources = new Map();

  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        walk(p);
        continue;
      }
      if (!ent.name.startsWith('gate-') || !ent.name.endsWith('.json')) continue;
      let record;
      try {
        record = JSON.parse(fs.readFileSync(p, 'utf8'));
      } catch {
        throw new Error(`evidence_malformed_json:${p}`);
      }
      const gateId = record.gateId ?? ent.name.replace(/^gate-/, '').replace(/\.json$/, '');
      assertGateRecordProvenance(record, gateId, { sourcePath: p });
      if (gateRecordsById.has(gateId)) {
        throw new Error(
          `evidence_merge_duplicate_gate:${gateId}:${gateSources.get(gateId)}:${p}`,
        );
      }
      gateRecordsById.set(gateId, record);
      gateSources.set(gateId, p);
    }
  };
  walk(absRaw);

  for (const [gateId, record] of gateRecordsById.entries()) {
    writeGateEvidence(absOut, record);
  }

  const copyTree = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        copyTree(p);
        continue;
      }
      if (ent.name.startsWith('gate-') && ent.name.endsWith('.json')) continue;
      const rel = path.relative(absRaw, p);
      const dest = path.join(absOut, rel);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      if (fs.existsSync(dest)) {
        const a = fs.readFileSync(p);
        const b = fs.readFileSync(dest);
        if (!a.equals(b)) {
          throw new Error(`evidence_merge_artifact_collision:${rel}`);
        }
        continue;
      }
      fs.copyFileSync(p, dest);
    }
  };
  copyTree(absRaw);
  return { uniqueGates: gateRecordsById.size, outDir: absOut };
}

export function readGateEvidenceFiles(outDir) {
  if (!fs.existsSync(outDir)) return [];
  const records = fs
    .readdirSync(outDir)
    .filter((f) => f.startsWith('gate-') && f.endsWith('.json'))
    .map((f) => JSON.parse(fs.readFileSync(path.join(outDir, f), 'utf8')));
  const seenIds = new Map();
  for (const r of records) {
    if (!r.gateId) continue;
    if (seenIds.has(r.gateId)) {
      throw new Error(`evidence_duplicate_gate_file:${r.gateId}:${seenIds.get(r.gateId)}`);
    }
    seenIds.set(r.gateId, r);
  }
  return records;
}

export function buildCanonicalScreenshotFilenameSet() {
  const scenarios = [
    'E01',
    'E02',
    'E03',
    'E04',
    'E05',
    'E06',
    'E07',
    'E08',
    'E09',
    'E10',
    'E11',
    'E12',
    'E13',
    'E14',
    'E15',
    'E16',
  ];
  const viewports = [
    'desktop-light-1440x900',
    'desktop-dark-1440x900',
    'mobile-light-390x844',
    'mobile-dark-390x844',
  ];
  const expected = new Set();
  for (const scenario of scenarios) {
    if (scenario === 'E16') continue;
    for (const vp of viewports) {
      expected.add(`${scenario}-${vp}.png`);
    }
  }
  for (const vp of viewports) {
    expected.add(`E16-${vp}.png`);
  }
  return expected;
}

function loadIntegratedCertificationContract(repoRoot) {
  const abs = path.join(repoRoot, CONTRACT_PATH);
  if (!fs.existsSync(abs)) {
    throw new Error(`integrated_contract_missing:${CONTRACT_PATH}`);
  }
  return JSON.parse(fs.readFileSync(abs, 'utf8'));
}

export function validateStructuredReportIntegrity(repoRoot, absReport, reparsed, gateId) {
  const { executions, raw } = extractTestExecutions(absReport, repoRoot);
  if (!raw || executions.length === 0) {
    throw new Error(`evidence_structured_report_empty_executions:${gateId}`);
  }
  const tallied = tallyExecutions(executions);
  if (tallied.passed !== reparsed.passed || tallied.failed !== reparsed.failed || tallied.skipped !== reparsed.skipped) {
    throw new Error(
      `evidence_report_count_reconcile_failed:${gateId}:aggregate=${JSON.stringify(reparsed)}:tallied=${JSON.stringify(tallied)}`,
    );
  }
  if (tallied.total !== reparsed.total) {
    throw new Error(`evidence_report_total_reconcile_failed:${gateId}:${tallied.total}!=${reparsed.total}`);
  }
  if (reparsed.failed > 0 || reparsed.skipped > 0) {
    throw new Error(`evidence_report_non_pass_execution:${gateId}:${JSON.stringify(reparsed)}`);
  }
  if (reparsed.success === false) {
    throw new Error(`evidence_report_success_false:${gateId}`);
  }
  if (raw.success === false && reparsed.kind === 'jest-json') {
    throw new Error(`evidence_jest_root_success_false:${gateId}`);
  }
}

export function assertUpstreamCiGateNeeds(needs) {
  const failed = Object.entries(needs).filter(([, v]) => v.result !== 'success').map(([k]) => k);
  if (failed.length > 0) {
    throw new Error(`[p2b5-ci-gate] upstream_failed:${failed.join(',')}`);
  }
}

export function assertCiExecutionIdentity(records) {
  const inCi = process.env.GITHUB_ACTIONS === 'true';
  if (!inCi) {
    return;
  }
  const expectedId = process.env.GITHUB_RUN_ID;
  const expectedAttempt = process.env.GITHUB_RUN_ATTEMPT;
  if (!expectedId || !expectedAttempt) {
    throw new Error('evidence_missing_github_run_context');
  }
  const expected = `${expectedId}:${expectedAttempt}`;
  for (const r of records) {
    if (r.ciRunId == null || r.ciRunAttempt == null || !r.ciRunIdentity) {
      throw new Error(`evidence_missing_execution_identity:${r.gateId}`);
    }
    if (r.ciRunIdentity !== expected) {
      throw new Error(`evidence_ci_run_identity_mismatch:${r.gateId}:${r.ciRunIdentity}!=${expected}`);
    }
  }
}

export function validateIntegratedAdversarialInventory(repoRoot, recordsByGateId, outDir) {
  const contract = loadIntegratedCertificationContract(repoRoot);
  const entries = contract.integratedAdversarial ?? [];
  if (entries.length !== 15) {
    return { ok: false, reason: `integrated_contract_count:${entries.length}` };
  }
  const missing = [];
  for (const int of entries) {
    const binding = int.bindings?.[0];
    if (!binding?.file || !binding?.title) {
      missing.push(`${int.id}:missing_binding`);
      continue;
    }
    const gateId = gateIdForBindingFile(binding.file);
    const record = recordsByGateId.get(gateId);
    if (!record) {
      missing.push(`${int.id}:missing_gate_record:${gateId}`);
      continue;
    }
    const rel = record.structuredReportRelative ?? toRepoRelativePath(repoRoot, record.structuredReportPath);
    const reportPath = resolveStructuredReportAbsolute(repoRoot, outDir, rel, record.structuredReportPath);
    if (!reportPath || !fs.existsSync(reportPath)) {
      missing.push(`${int.id}:missing_structured_report:${gateId}`);
      continue;
    }
    const { executions } = extractTestExecutions(reportPath, repoRoot);
    const match = executions.find(
      (e) => fileMatchesBinding(e.suiteFile || e.file, binding.file, repoRoot) && e.title === binding.title,
    );
    if (!match) {
      missing.push(`${int.id}:exact_binding_not_found:${binding.file}::${binding.title}`);
      continue;
    }
    if (match.status !== 'passed') {
      missing.push(`${int.id}:binding_not_passed:${match.status}`);
    }
  }
  if (missing.length > 0) {
    return { ok: false, reason: 'integrated_adversarial_missing_tests', missing };
  }
  return { ok: true, inventory: entries.map((e) => e.id) };
}

export function p2aEvidenceDir(repoRoot, options = {}) {
  if (process.env.MASTER_DASHBOARD_P2A_EVIDENCE_DIR) {
    return path.resolve(process.env.MASTER_DASHBOARD_P2A_EVIDENCE_DIR);
  }
  if (options.evidenceDir) {
    return path.join(options.evidenceDir, 'p2a-r3');
  }
  return path.join(repoRoot, 'master-dashboard-p2b5-cert-evidence', 'p2a-r3');
}

export function validatePlaywrightScreenshotArtifacts(repoRoot, p2aDir, expectedScreenshotManifest) {
  const manifestPath = path.join(p2aDir, 'screenshot-manifest.json');
  if (!fs.existsSync(manifestPath)) {
    return { ok: false, reason: 'screenshot_manifest_json_missing', manifestPath };
  }
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  } catch {
    return { ok: false, reason: 'screenshot_manifest_json_invalid' };
  }
  const rows = parsed.rows ?? [];
  if (rows.length !== expectedScreenshotManifest) {
    return {
      ok: false,
      reason: `screenshot_manifest_rows:${rows.length}/${expectedScreenshotManifest}`,
      manifestEntries: rows.length,
    };
  }
  const seen = new Set();
  let verifiedFiles = 0;
  const missing = [];
  const empty = [];
  for (const row of rows) {
    const rel = row.screenshotPath ?? row.path;
    if (!rel) {
      missing.push('(missing path)');
      continue;
    }
    const candidates = [
      path.isAbsolute(rel) ? rel : null,
      path.join(p2aDir, path.basename(String(rel))),
      path.resolve(String(rel)),
    ].filter(Boolean);
    const finalPath = candidates.find((p) => fs.existsSync(p));
    if (!finalPath) {
      missing.push(String(rel));
      continue;
    }
    const base = path.basename(finalPath);
    if (seen.has(base)) {
      return { ok: false, reason: `screenshot_duplicate_filename:${base}` };
    }
    seen.add(base);
    const stat = fs.statSync(finalPath);
    if (stat.size < 64) {
      empty.push(finalPath);
      continue;
    }
    const png = validatePngScreenshotFile(finalPath, base);
    if (!png.ok) {
      return { ok: false, reason: `screenshot_invalid_png:${png.reason}` };
    }
    verifiedFiles += 1;
  }
  if (missing.length > 0) {
    return {
      ok: false,
      reason: `screenshot_files_missing:${missing.length}`,
      missing: missing.slice(0, 8),
      manifestEntries: rows.length,
      verifiedFiles,
    };
  }
  if (empty.length > 0) {
    return { ok: false, reason: `screenshot_files_empty:${empty.length}`, empty: empty.slice(0, 5) };
  }
  if (verifiedFiles !== expectedScreenshotManifest) {
    return {
      ok: false,
      reason: `screenshot_verified_count:${verifiedFiles}/${expectedScreenshotManifest}`,
      manifestEntries: rows.length,
      verifiedFiles,
    };
  }
  const expectedFiles = buildCanonicalScreenshotFilenameSet();
  for (const row of rows) {
    const file = path.basename(String(row.screenshotPath ?? row.screenshotFile ?? row.path ?? ''));
    if (!file || !expectedFiles.has(file)) {
      return { ok: false, reason: `screenshot_unexpected_manifest_file:${file || '(empty)'}` };
    }
    const expectedName = `${row.scenario}-${row.viewport}.png`;
    if (file !== expectedName) {
      return { ok: false, reason: `screenshot_manifest_filename_mismatch:${file}!=${expectedName}` };
    }
  }
  if (expectedFiles.size !== rows.length) {
    return { ok: false, reason: `screenshot_canonical_coverage:${rows.length}/${expectedFiles.size}` };
  }
  return {
    ok: true,
    manifestEntries: rows.length,
    verifiedFiles,
    manifestPath,
    uniqueScreenshots: verifiedFiles,
  };
}

export function assertEvidenceComplete({
  repoRoot,
  outDir,
  mandatoryGateIds,
  testedCodeSha,
  expectedPlaywrightCases,
  expectedOrganizationsNavPlaywrightCases,
  expectedProspectsSmokePlaywrightCases,
  expectedScreenshotManifest,
  p2aDir,
}) {
  const records = readGateEvidenceFiles(outDir);
  if (records.length === 0) {
    throw new Error('evidence_missing_all_gate_records');
  }
  const byId = new Map();
  for (const r of records) {
    if (byId.has(r.gateId)) {
      throw new Error(`evidence_duplicate_gate:${r.gateId}`);
    }
    byId.set(r.gateId, r);
  }
  const missing = mandatoryGateIds.filter((id) => !byId.has(id));
  if (missing.length > 0) {
    const inCi = process.env.GITHUB_ACTIONS === 'true';
    const attempt = process.env.GITHUB_RUN_ATTEMPT ?? '?';
    const suffix = inCi
      ? `;evidence_incomplete_current_attempt=1;run_attempt=${attempt};operator_guidance=${PARTIAL_RERUN_OPERATOR_GUIDANCE}`
      : '';
    throw new Error(`evidence_missing_gates:${missing.join(',')}${suffix}`);
  }
  const extra = [...byId.keys()].filter((id) => !mandatoryGateIds.includes(id));
  if (extra.length > 0) {
    throw new Error(`evidence_unexpected_gates:${extra.join(',')}`);
  }

  assertCiExecutionIdentity(records);
  const ciIdentities = new Set(records.map((r) => r.ciRunIdentity).filter((v) => v && v !== 'local:0'));
  if (ciIdentities.size > 1) {
    throw new Error(`evidence_ci_run_identity_mismatch:${[...ciIdentities].join('|')}`);
  }

  for (const id of mandatoryGateIds) {
    const r = byId.get(id);
    if (!r.testedCodeSha || r.testedCodeSha === 'unknown') {
      throw new Error(`evidence_missing_sha:${id}`);
    }
    if (r.testedCodeSha !== testedCodeSha) {
      throw new Error(`evidence_sha_mismatch:${id}:${r.testedCodeSha}!=${testedCodeSha}`);
    }
    if (r.exitStatus !== 0) {
      throw new Error(`evidence_gate_failed:${id}:exit=${r.exitStatus}`);
    }
    if (!GATES_WITHOUT_STRUCTURED_TEST_COUNTS.has(id)) {
      const counts = r.counts ?? {};
      if (!STRUCTURED_COUNT_KINDS.has(counts.kind)) {
        throw new Error(`evidence_non_structured_test_counts:${id}:${JSON.stringify(counts)}`);
      }
      if (counts.total == null || counts.passed == null || counts.failed == null || counts.skipped == null) {
        throw new Error(`evidence_incomplete_count_fields:${id}:${JSON.stringify(counts)}`);
      }
      if (counts.total === 0) {
        throw new Error(`evidence_zero_test_counts:${id}`);
      }
      if (counts.failed > 0) {
        throw new Error(`evidence_tests_failed:${id}:${counts.failed}`);
      }
      if (counts.skipped > 0) {
        throw new Error(`evidence_tests_skipped:${id}:${counts.skipped}`);
      }
      const rel = r.structuredReportRelative ?? toRepoRelativePath(repoRoot, r.structuredReportPath);
      if (!rel) {
        throw new Error(`evidence_structured_report_path_missing:${id}`);
      }
      const absReport = resolveStructuredReportAbsolute(repoRoot, outDir, rel, r.structuredReportPath);
      if (!absReport || !fs.existsSync(absReport)) {
        throw new Error(`evidence_structured_report_missing:${id}:${rel}`);
      }
      const reparsed = parseStructuredReportFile(absReport);
      if (!reparsed || !STRUCTURED_COUNT_KINDS.has(reparsed.kind)) {
        throw new Error(`evidence_structured_report_malformed:${id}`);
      }
      if (
        reparsed.passed !== counts.passed ||
        reparsed.failed !== counts.failed ||
        reparsed.skipped !== counts.skipped ||
        reparsed.total !== counts.total
      ) {
        throw new Error(
          `evidence_structured_report_stale:${id}:record=${JSON.stringify(counts)}:file=${JSON.stringify(reparsed)}`,
        );
      }
      validateStructuredReportIntegrity(repoRoot, absReport, reparsed, id);
    }
  }

  const inventory = validateIntegratedAdversarialInventory(repoRoot, byId, outDir);
  if (!inventory.ok) {
    throw new Error(`evidence_integrated_inventory_invalid:${inventory.reason}:${JSON.stringify(inventory.missing ?? [])}`);
  }

  const pw = byId.get('GATE_PLAYWRIGHT_P2A');
  if (pw) {
    const counts = pw.counts ?? {};
    const passed = counts.passed ?? counts.total ?? 0;
    if (passed !== expectedPlaywrightCases) {
      throw new Error(`evidence_playwright_count:${passed}!=${expectedPlaywrightCases}`);
    }
    if (counts.failed > 0 || counts.skipped > 0) {
      throw new Error(`evidence_playwright_incomplete:${JSON.stringify(counts)}`);
    }
    const resolvedP2a = p2aDir ?? p2aEvidenceDir(repoRoot, { evidenceDir: outDir });
    const manifest = validatePlaywrightScreenshotArtifacts(repoRoot, resolvedP2a, expectedScreenshotManifest);
    if (!manifest.ok) {
      throw new Error(`evidence_screenshot_manifest_invalid:${manifest.reason ?? 'unknown'}`);
    }
    pw.screenshotManifest = manifest;
  }

  const orgPw = byId.get('GATE_PLAYWRIGHT_ORGANIZATIONS_NAV');
  if (orgPw && expectedOrganizationsNavPlaywrightCases != null) {
    const counts = orgPw.counts ?? {};
    const passed = counts.passed ?? counts.total ?? 0;
    if (passed !== expectedOrganizationsNavPlaywrightCases) {
      throw new Error(
        `evidence_organizations_playwright_count:${passed}!=${expectedOrganizationsNavPlaywrightCases}`,
      );
    }
    if (counts.failed > 0 || counts.skipped > 0) {
      throw new Error(`evidence_organizations_playwright_incomplete:${JSON.stringify(counts)}`);
    }
  }

  const prospectsPw = byId.get('GATE_PLAYWRIGHT_PROSPECTS_SMOKE');
  if (prospectsPw && expectedProspectsSmokePlaywrightCases != null) {
    const counts = prospectsPw.counts ?? {};
    const passed = counts.passed ?? counts.total ?? 0;
    if (passed !== expectedProspectsSmokePlaywrightCases) {
      throw new Error(
        `evidence_prospects_smoke_playwright_count:${passed}!=${expectedProspectsSmokePlaywrightCases}`,
      );
    }
    if (counts.failed > 0 || counts.skipped > 0) {
      throw new Error(`evidence_prospects_smoke_playwright_incomplete:${JSON.stringify(counts)}`);
    }
  }

  const aggregate = {
    testedCodeSha,
    recordedAt: new Date().toISOString(),
    executionIdentity: `${testedCodeSha}:p2b5-certification`,
    ciRunIdentity: records[0]?.ciRunIdentity ?? null,
    gates: mandatoryGateIds.map((id) => byId.get(id)),
    expectedPlaywrightCases,
    expectedOrganizationsNavPlaywrightCases,
  expectedProspectsSmokePlaywrightCases,
    expectedScreenshotManifest,
    gateCount: mandatoryGateIds.length,
  };
  fs.writeFileSync(path.join(outDir, 'certification-evidence.json'), `${JSON.stringify(aggregate, null, 2)}\n`);
  return aggregate;
}