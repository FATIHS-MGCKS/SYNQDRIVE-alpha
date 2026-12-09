#!/usr/bin/env node
/**
 * USR-P3B.4 SEAL-D Playwright gate — five mandatory specs, per-suite execution reports,
 * mandatory case reconciliation (passed / failed / skipped / missing).
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../..');
const manifestPath =
  process.env.USR_P3B4_SEAL_D_MANIFEST ??
  path.join(__dirname, 'usr-p3b4-seal-d-frontend-gate-manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const pw = manifest.playwright;

const outDir =
  process.env.USR_P3B4_SEAL_D_PLAYWRIGHT_REPORT_DIR ??
  path.join(repoRoot, 'usr-p3b4-seal-d-evidence/playwright');
fs.mkdirSync(outDir, { recursive: true });
const summaryPath = path.join(outDir, 'usr-p3b4-seal-d-playwright.summary.json');

const frontendCwd = path.join(repoRoot, pw.workingDirectory);
const e2eDir = path.join(frontendCwd, 'e2e');

const suiteSpecs = pw.suites.map((s) => s.spec);
if (
  pw.requiredSpecs.length !== suiteSpecs.length ||
  !pw.requiredSpecs.every((spec, index) => spec === suiteSpecs[index])
) {
  console.error('::error::requiredSpecs must match suites binding one-to-one');
  process.exit(1);
}

for (const spec of pw.requiredSpecs) {
  if (!fs.existsSync(path.join(e2eDir, spec))) {
    console.error(`::error::Missing required Playwright spec: ${spec}`);
    process.exit(1);
  }
}

function resolveSuiteProjects(projects) {
  if (projects === '__all__') return [...pw.allProjects];
  if (Array.isArray(projects) && projects.length === 1 && projects[0] === '__all__') {
    return [...pw.allProjects];
  }
  return Array.isArray(projects) ? [...projects] : [projects];
}

const suites = pw.suites.map((s) => ({
  ...s,
  projects: resolveSuiteProjects(s.projects),
}));

function usesFullProjectMatrix(projects) {
  return (
    projects.length === pw.allProjects.length &&
    pw.allProjects.every((name) => projects.includes(name))
  );
}

function buildPlaywrightArgs(spec, projects, mode) {
  const args = ['playwright', 'test', '-c', pw.configRelative, spec];
  if (mode === 'list') args.push('--list');
  if (!usesFullProjectMatrix(projects)) {
    for (const p of projects) args.push('--project', p);
  }
  return args;
}

function mandatoryKey({ project, file, line, title }) {
  const base = String(file).replace(/^e2e\//, '').replace(/^\.\//, '');
  return `${project}::${base}:${line}::${title}`;
}

function parseListOutput(text, specFile) {
  const cases = [];
  for (const line of text.split('\n')) {
    const m = line.match(/^\s+\[([^\]]+)\]\s+›\s+([^:]+):(\d+):\d+\s+›\s+(.+)$/);
    if (!m) continue;
    const file = path.basename(m[2].trim());
    if (file !== specFile) continue;
    cases.push({
      project: m[1].trim(),
      file,
      line: Number(m[3]),
      title: m[4].trim(),
    });
  }
  return cases;
}

function gateEnvForSpec(spec, jsonReportPath) {
  const includeNegative = spec.includes('negative-harness-only');
  return {
    ...process.env,
    CI: 'true',
    USR_P3B4_SEAL_D_INCLUDE_NEGATIVE_HARNESS: includeNegative ? '1' : '',
    USR_P3B4_SEAL_D_PLAYWRIGHT_JSON_REPORT: jsonReportPath ?? process.env.USR_P3B4_SEAL_D_PLAYWRIGHT_JSON_REPORT,
  };
}

function listMandatoryCases(spec, projects) {
  const proc = spawnSync('npx', buildPlaywrightArgs(spec, projects, 'list'), {
    cwd: frontendCwd,
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
    env: gateEnvForSpec(spec),
  });
  const text = `${proc.stdout}\n${proc.stderr}`;
  const match = text.match(/Total:\s+(\d+)\s+tests/);
  if (proc.status !== 0 || !match) {
    const tail = text.trim().split('\n').slice(-20).join('\n');
    console.error(`::error::Playwright --list failed for ${spec} (exit=${proc.status ?? 'null'})\n${tail}`);
    return { cases: [], listed: 0 };
  }
  const specFile = path.basename(spec);
  const cases = parseListOutput(text, specFile);
  return { cases, listed: Number(match[1]) };
}

function readExecutionResults(jsonPath) {
  const results = new Map();
  if (!jsonPath || !fs.existsSync(jsonPath)) return results;
  const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

  const walk = (nodes, parentFile = '', titlePrefixes = []) => {
    for (const suite of nodes ?? []) {
      const file = path.basename(suite.file ?? parentFile ?? '');
      const suiteTitle = typeof suite.title === 'string' ? suite.title.trim() : '';
      const isFileSuite = suiteTitle.endsWith('.spec.ts') || suiteTitle.endsWith('.test.ts');
      const prefixes =
        suiteTitle && !isFileSuite && suiteTitle !== file
          ? [...titlePrefixes, suiteTitle]
          : titlePrefixes;

      for (const spec of suite.specs ?? []) {
        const line = spec.line;
        const title =
          prefixes.length > 0 ? [...prefixes, spec.title].join(' › ') : spec.title;
        for (const test of spec.tests ?? []) {
          const project = test.projectName ?? test.projectId ?? 'unknown';
          const status = test.results?.[0]?.status ?? 'missing';
          results.set(mandatoryKey({ project, file, line, title }), status);
        }
      }
      walk(suite.suites, file || parentFile, prefixes);
    }
  };
  walk(data.suites);
  return results;
}

function reconcileMandatory(mandatoryCases, executionResults) {
  const cases = [];
  const counts = { passed: 0, failed: 0, skipped: 0, missing: 0 };
  for (const c of mandatoryCases) {
    const key = mandatoryKey(c);
    const raw = executionResults.get(key);
    let status;
    if (raw === undefined) {
      status = 'missing';
      counts.missing += 1;
    } else if (raw === 'passed') {
      status = 'passed';
      counts.passed += 1;
    } else if (raw === 'skipped') {
      status = 'skipped';
      counts.skipped += 1;
    } else {
      status = 'failed';
      counts.failed += 1;
    }
    cases.push({ ...c, status, resultStatus: raw ?? null });
  }
  return { cases, counts };
}

function runSuite(spec, projects, jsonReportPath) {
  return spawnSync('npx', buildPlaywrightArgs(spec, projects, 'run'), {
    cwd: frontendCwd,
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
    env: gateEnvForSpec(spec, jsonReportPath),
  });
}

const suiteResults = [];
let totalListed = 0;
let gateOk = true;

for (const suite of suites) {
  const { cases: mandatoryCases, listed } = listMandatoryCases(suite.spec, suite.projects);
  if (listed < suite.minTests || mandatoryCases.length < suite.minTests) {
    console.error(
      `::error::Playwright selection invalid for ${suite.id}: listed=${listed} mandatory=${mandatoryCases.length} min=${suite.minTests}`,
    );
    process.exit(1);
  }
  totalListed += listed;

  const suiteJsonPath = path.join(outDir, `usr-p3b4-seal-d-playwright-suite-${suite.id}.json`);
  const suiteReportPath = path.join(outDir, `usr-p3b4-seal-d-playwright-suite-${suite.id}.execution.json`);

  const run = runSuite(suite.spec, suite.projects, suiteJsonPath);
  const executionResults = readExecutionResults(suiteJsonPath);
  const reconciliation = reconcileMandatory(mandatoryCases, executionResults);
  const suiteOk =
    run.status === 0 &&
    reconciliation.counts.failed === 0 &&
    reconciliation.counts.skipped === 0 &&
    reconciliation.counts.missing === 0 &&
    reconciliation.counts.passed === mandatoryCases.length;

  if (!suiteOk) gateOk = false;

  const suiteReport = {
    gate: 'USR_P3B4_SEAL_D_PLAYWRIGHT_SUITE',
    suiteId: suite.id,
    spec: suite.spec,
    projects: suite.projects,
    listed,
    minTests: suite.minTests,
    runExitCode: run.status ?? 1,
    jsonReport: suiteJsonPath,
    reconciliation: reconciliation.counts,
    mandatoryCases: reconciliation.cases,
    success: suiteOk,
  };
  fs.writeFileSync(suiteReportPath, `${JSON.stringify(suiteReport, null, 2)}\n`);

  if (!suiteOk) {
    process.stderr.write(run.stdout);
    process.stderr.write(run.stderr);
    console.error(`::error::Suite ${suite.id} mandatory reconciliation failed`, reconciliation.counts);
  }

  suiteResults.push({
    id: suite.id,
    spec: suite.spec,
    listed,
    minTests: suite.minTests,
    executionReport: suiteReportPath,
    reconciliation: reconciliation.counts,
    status: suiteOk ? 'passed' : 'failed',
    exitCode: run.status ?? 1,
  });
}

const summary = {
  gate: 'USR_P3B4_SEAL_D_PLAYWRIGHT',
  requiredSpecs: pw.requiredSpecs,
  suites: suiteResults,
  totalListed,
  minTotalTests: pw.minTotalTests,
  success:
    gateOk &&
    totalListed >= pw.minTotalTests &&
    suiteResults.length === pw.suites.length &&
    suiteResults.every((s) => s.status === 'passed'),
};

fs.writeFileSync(summaryPath, `${JSON.stringify(summary, null, 2)}\n`);

if (!summary.success) {
  console.error('::error::Playwright SEAL-D gate failed', summary);
  process.exit(1);
}

console.log(`USR_P3B4_SEAL_D_PLAYWRIGHT=PASS total=${totalListed}`);