/**
 * Extract per-test executions from structured runner JSON for certification authority.
 */
import fs from 'node:fs';
import path from 'node:path';

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export function isValidPngFile(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length < PNG_SIGNATURE.length) return false;
  return buf.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE);
}

export function normalizeRepoFilePath(repoRoot, suitePath) {
  if (!suitePath) return '';
  const norm = suitePath.split(path.sep).join('/');
  const rel = path.relative(repoRoot, path.isAbsolute(suitePath) ? suitePath : path.join(repoRoot, suitePath));
  if (!rel.startsWith('..')) {
    return rel.split(path.sep).join('/');
  }
  const idx = norm.indexOf('/backend/');
  if (idx >= 0) return norm.slice(idx + 1);
  const idxF = norm.indexOf('/frontend/');
  if (idxF >= 0) return norm.slice(idxF + 1);
  return norm.split('/').slice(-3).join('/');
}

export function fileMatchesBinding(suiteFile, bindingFile, repoRoot) {
  const binding = bindingFile.split(path.sep).join('/');
  const suite = normalizeRepoFilePath(repoRoot, suiteFile);
  return suite === binding || suite.endsWith(`/${binding}`) || path.basename(suite) === path.basename(binding);
}

export function extractJestExecutions(reportPath, repoRoot) {
  const data = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  const out = [];
  for (const suite of data.testResults ?? []) {
    const suiteFile = suite.name ?? '';
    for (const assertion of suite.assertionResults ?? []) {
      out.push({
        file: normalizeRepoFilePath(repoRoot, suiteFile),
        suiteFile,
        title: String(assertion.title ?? ''),
        fullName: String(assertion.fullName ?? assertion.title ?? ''),
        status: String(assertion.status ?? 'unknown'),
      });
    }
  }
  return { executions: out, raw: data };
}

export function extractVitestExecutions(reportPath, repoRoot) {
  const data = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  const out = [];
  for (const suite of data.testResults ?? []) {
    const suiteFile = suite.name ?? suite.testFilePath ?? '';
    const assertions = suite.assertionResults ?? [];
    if (assertions.length > 0) {
      for (const assertion of assertions) {
        out.push({
          file: normalizeRepoFilePath(repoRoot, suiteFile),
          suiteFile,
          title: String(assertion.title ?? ''),
          fullName: String(assertion.fullName ?? assertion.title ?? ''),
          status: String(assertion.status ?? 'unknown'),
        });
      }
      continue;
    }
    if (suite.status) {
      out.push({
        file: normalizeRepoFilePath(repoRoot, suiteFile),
        suiteFile,
        title: String(suite.name ?? path.basename(suiteFile)),
        fullName: String(suite.name ?? ''),
        status: String(suite.status),
      });
    }
  }
  return { executions: out, raw: data };
}

export function extractPlaywrightExecutions(reportPath) {
  const data = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  const out = [];
  const walk = (nodes, fileHint = '') => {
    for (const s of nodes ?? []) {
      const file = s.file ?? fileHint;
      for (const spec of s.specs ?? []) {
        const specFile = spec.file ?? file;
        for (const t of spec.tests ?? []) {
          const st = t.results?.[0]?.status ?? 'unknown';
          out.push({
            file: specFile,
            suiteFile: specFile,
            title: String(spec.title ?? t.title ?? ''),
            fullName: String(spec.title ?? ''),
            status: String(st),
          });
        }
      }
      walk(s.suites, file);
    }
  };
  walk(data.suites ?? []);
  return { executions: out, raw: data };
}

export function extractTestExecutions(reportPath, repoRoot) {
  if (!reportPath || !fs.existsSync(reportPath)) {
    return { executions: [], raw: null };
  }
  const base = path.basename(reportPath);
  if (base.endsWith('.vitest.json')) {
    return extractVitestExecutions(reportPath, repoRoot);
  }
  if (base.endsWith('.playwright.json')) {
    return extractPlaywrightExecutions(reportPath);
  }
  return extractJestExecutions(reportPath, repoRoot);
}

export function tallyExecutions(executions) {
  const tallied = { passed: 0, failed: 0, skipped: 0, total: 0 };
  for (const e of executions) {
    const st = e.status;
    if (st === 'passed') tallied.passed += 1;
    else if (st === 'skipped' || st === 'pending' || st === 'todo') tallied.skipped += 1;
    else tallied.failed += 1;
    tallied.total += 1;
  }
  return tallied;
}

export function gateIdForBindingFile(bindingFile) {
  const f = bindingFile.split(path.sep).join('/');
  if (f.startsWith('frontend/')) return 'GATE_FRONTEND_DASHBOARD';
  if (f.includes('master-dashboard-p2b5-fail-closed-negative')) return 'GATE_FAIL_CLOSED_NEGATIVE';
  if (f.includes('p2b4-sec-closeout')) return 'GATE_BACKEND_BOUNDED';
  return 'GATE_INTEGRATED_ADVERSARIAL';
}