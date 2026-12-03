#!/usr/bin/env node
/**
 * Verified per-gate execution evidence helpers (P2B.5).
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

export function gitHeadSha(repoRoot) {
  const r = spawnSync('git', ['-C', repoRoot, 'rev-parse', 'HEAD'], { encoding: 'utf8' });
  return (r.stdout ?? '').trim() || 'unknown';
}

export function parseTestCounts(stdout, stderr) {
  const blob = `${stdout}\n${stderr}`;
  const suite = blob.match(/Test Suites:\s+(\d+) failed,\s*(\d+) passed,\s*(\d+) total/);
  const suite2 = blob.match(/Test Suites:\s+(\d+) passed,\s*(\d+) total/);
  const tests = blob.match(/Tests:\s+(?:(\d+) failed,\s*)?(?:(\d+) skipped,\s*)?(\d+) passed,\s*(\d+) total/);
  const vitestFiles = blob.match(/Test Files\s+(\d+) failed \| (\d+) passed \((\d+)\)/);
  const vitestTests = blob.match(/Tests\s+(\d+) failed(?: \| (\d+) passed)? \((\d+)\)/);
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
  if (playwrightList) {
    const n = Number(playwrightList[1]);
    return { kind: 'playwright', passed: n, failed: 0, skipped: 0, total: n };
  }
  if (playwrightInline && (blob.includes('playwright') || blob.includes('desktop-1440'))) {
    const n = Number(playwrightInline[1]);
    return { kind: 'playwright', passed: n, failed: 0, skipped: 0, total: n };
  }
  if (suite2) {
    return { kind: 'jest', passed: Number(suite2[1]), total: Number(suite2[2]), failed: 0, skipped: 0 };
  }
  if (suite) {
    return {
      kind: 'jest',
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

export function validatePlaywrightScreenshotManifest(repoRoot, stdout) {
  const match = stdout.match(/P2A screenshot matrix manifest \((\d+)\/(\d+)\)/);
  if (!match) {
    return { ok: false, reason: 'screenshot_manifest_line_missing' };
  }
  const seen = Number(match[1]);
  const expected = Number(match[2]);
  if (seen !== expected) {
    return { ok: false, reason: `screenshot_manifest_count_mismatch:${seen}/${expected}` };
  }
  const spec = path.join(repoRoot, 'frontend/e2e/master-dashboard-p2a-r3.spec.ts');
  const source = fs.readFileSync(spec, 'utf8');
  const manifestBlock = source.match(/SCREENSHOT_MATRIX\s*=\s*\[([\s\S]*?)\]\s*as const/);
  if (!manifestBlock) {
    return { ok: false, reason: 'screenshot_matrix_source_missing' };
  }
  const entries = [...manifestBlock[1].matchAll(/file:\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
  if (entries.length !== expected) {
    return { ok: false, reason: `screenshot_matrix_declared_${entries.length}_expected_${expected}` };
  }
  const missing = entries.filter((rel) => !fs.existsSync(path.join(repoRoot, 'frontend', rel)));
  if (missing.length > 0) {
    return { ok: false, reason: `screenshot_files_missing:${missing.length}`, missing: missing.slice(0, 5) };
  }
  return { ok: true, manifestEntries: entries.length, verifiedFiles: entries.length };
}

export function assertEvidenceComplete({
  repoRoot,
  outDir,
  mandatoryGateIds,
  testedCodeSha,
  expectedPlaywrightCases,
  expectedScreenshotManifest,
}) {
  const records = readGateEvidenceFiles(outDir);
  const byId = new Map(records.map((r) => [r.gateId, r]));
  const missing = mandatoryGateIds.filter((id) => !byId.has(id));
  if (missing.length > 0) {
    throw new Error(`evidence_missing_gates:${missing.join(',')}`);
  }
  for (const id of mandatoryGateIds) {
    const r = byId.get(id);
    if (r.exitStatus !== 0) {
      throw new Error(`evidence_gate_failed:${id}:exit=${r.exitStatus}`);
    }
    if (r.testedCodeSha && r.testedCodeSha !== testedCodeSha) {
      throw new Error(`evidence_sha_mismatch:${id}:${r.testedCodeSha}!=${testedCodeSha}`);
    }
  }
  const pw = byId.get('GATE_PLAYWRIGHT_P2A');
  if (pw) {
    let passed = pw.counts?.passed ?? pw.counts?.total ?? 0;
    if (passed < expectedPlaywrightCases && pw.exitStatus === 0) {
      const reparsed = parseTestCounts(pw.stdoutTail ?? '', pw.stderrTail ?? '');
      if (reparsed.kind === 'playwright' && reparsed.passed >= expectedPlaywrightCases) {
        passed = reparsed.passed;
        pw.counts = reparsed;
      }
    }
    if (passed < expectedPlaywrightCases) {
      throw new Error(`evidence_playwright_count:${passed}<${expectedPlaywrightCases}`);
    }
    const manifest = pw.screenshotManifest;
    const entries = manifest?.manifestEntries ?? manifest?.verifiedFiles ?? 0;
    if (entries < expectedScreenshotManifest) {
      throw new Error(`evidence_screenshot_manifest_invalid:${JSON.stringify(manifest)}`);
    }
    if (manifest?.ok === false) {
      throw new Error(`evidence_screenshot_manifest_invalid:${manifest.reason ?? 'unknown'}`);
    }
  }
  const aggregate = {
    testedCodeSha,
    recordedAt: new Date().toISOString(),
    gates: records,
    expectedPlaywrightCases,
    expectedScreenshotManifest,
  };
  fs.writeFileSync(path.join(outDir, 'certification-evidence.json'), `${JSON.stringify(aggregate, null, 2)}\n`);
  return aggregate;
}