#!/usr/bin/env node
/**
 * Verified per-gate execution evidence helpers (P2B.5).
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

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
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  if (data.numTotalTests == null || data.testResults != null) return null;
  const failed = Number(data.numFailedTests ?? 0);
  const passed = Number(data.numPassedTests ?? 0);
  const skipped = Number(data.numSkippedTests ?? 0);
  const total = Number(data.numTotalTests ?? passed + failed + skipped);
  return { kind: 'vitest-json', failed, passed, skipped, total, success: failed === 0 };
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

export function readGateEvidenceFiles(outDir) {
  if (!fs.existsSync(outDir)) return [];
  return fs
    .readdirSync(outDir)
    .filter((f) => f.startsWith('gate-') && f.endsWith('.json'))
    .map((f) => JSON.parse(fs.readFileSync(path.join(outDir, f), 'utf8')));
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
  const spec = path.join(repoRoot, 'frontend/e2e/master-dashboard-p2a-r3.spec.ts');
  const source = fs.readFileSync(spec, 'utf8');
  const manifestBlock = source.match(/SCREENSHOT_MATRIX\s*=\s*\[([\s\S]*?)\]\s*as const/);
  if (!manifestBlock) {
    return { ok: false, reason: 'screenshot_matrix_source_missing' };
  }
  const declared = [...manifestBlock[1].matchAll(/file:\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
  if (declared.length !== expectedScreenshotManifest) {
    return { ok: false, reason: `screenshot_matrix_declared_${declared.length}_expected_${expectedScreenshotManifest}` };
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
    throw new Error(`evidence_missing_gates:${missing.join(',')}`);
  }
  const extra = [...byId.keys()].filter((id) => !mandatoryGateIds.includes(id));
  if (extra.length > 0) {
    throw new Error(`evidence_unexpected_gates:${extra.join(',')}`);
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
      if (counts.kind === 'unknown' || counts.total === 0) {
        throw new Error(`evidence_zero_or_unknown_test_counts:${id}:${JSON.stringify(counts)}`);
      }
      if (counts.failed > 0) {
        throw new Error(`evidence_tests_failed:${id}:${counts.failed}`);
      }
      if (counts.skipped > 0) {
        throw new Error(`evidence_tests_skipped:${id}:${counts.skipped}`);
      }
      if (r.structuredReportPath && !fs.existsSync(r.structuredReportPath)) {
        throw new Error(`evidence_structured_report_missing:${id}`);
      }
    }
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

  const aggregate = {
    testedCodeSha,
    recordedAt: new Date().toISOString(),
    executionIdentity: `${testedCodeSha}:p2b5-certification`,
    gates: mandatoryGateIds.map((id) => byId.get(id)),
    expectedPlaywrightCases,
    expectedScreenshotManifest,
    gateCount: mandatoryGateIds.length,
  };
  fs.writeFileSync(path.join(outDir, 'certification-evidence.json'), `${JSON.stringify(aggregate, null, 2)}\n`);
  return aggregate;
}