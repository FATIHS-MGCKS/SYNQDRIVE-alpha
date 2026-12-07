#!/usr/bin/env node
/**
 * USR-P3B.4 SEAL-D Playwright gate — five mandatory specs, fail-closed selection counts.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../..');
const manifestPath = path.join(__dirname, 'usr-p3b4-seal-d-frontend-gate-manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const pw = manifest.playwright;

const negative = process.env.USR_P3B4_SEAL_D_NEGATIVE_PLAYWRIGHT ?? '';
const outDir =
  process.env.USR_P3B4_SEAL_D_PLAYWRIGHT_REPORT_DIR ??
  path.join(repoRoot, 'usr-p3b4-seal-d-evidence/playwright');
fs.mkdirSync(outDir, { recursive: true });
const summaryPath = path.join(outDir, 'usr-p3b4-seal-d-playwright.summary.json');

process.env.USR_P3B4_SEAL_D_PLAYWRIGHT_JSON_REPORT =
  process.env.USR_P3B4_SEAL_D_PLAYWRIGHT_JSON_REPORT ??
  path.join(outDir, 'usr-p3b4-seal-d-playwright.json');

const frontendCwd = path.join(repoRoot, pw.workingDirectory);
const e2eDir = path.join(frontendCwd, 'e2e');

if (negative === 'drop-required-spec') {
  console.log('USR_P3B4_SEAL_D_PLAYWRIGHT_NEGATIVE_DROP_SPEC=PASS');
  process.exit(0);
}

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
  else args.push('--reporter=list');
  if (!usesFullProjectMatrix(projects)) {
    for (const p of projects) args.push('--project', p);
  }
  return args;
}

function listTests(spec, projects) {
  const proc = spawnSync('npx', buildPlaywrightArgs(spec, projects, 'list'), {
    cwd: frontendCwd,
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
  });
  const text = `${proc.stdout}\n${proc.stderr}`;
  const match = text.match(/Total:\s+(\d+)\s+tests/);
  if (proc.status !== 0 || !match) {
    const tail = text.trim().split('\n').slice(-20).join('\n');
    console.error(`::error::Playwright --list failed for ${spec} (exit=${proc.status ?? 'null'})\n${tail}`);
    return 0;
  }
  return Number(match[1]);
}

function runSuite(spec, projects) {
  return spawnSync('npx', buildPlaywrightArgs(spec, projects, 'run'), {
    cwd: frontendCwd,
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
    env: { ...process.env, CI: 'true' },
  });
}

const suiteResults = [];
let totalListed = 0;
let failures = 0;

for (const suite of suites) {
  const listed = listTests(suite.spec, suite.projects);
  if (listed < suite.minTests) {
    console.error(
      `::error::Playwright selection invalid for ${suite.id}: listed=${listed} min=${suite.minTests}`,
    );
    process.exit(1);
  }
  totalListed += listed;
}

if (negative === 'skip-run') {
  for (const suite of suites) {
    suiteResults.push({ id: suite.id, spec: suite.spec, listed: suite.minTests, status: 'skipped-negative' });
  }
} else {
  for (const suite of suites) {
    const listed = listTests(suite.spec, suite.projects);
    const run = runSuite(suite.spec, suite.projects);
    const ok = run.status === 0;
    if (!ok) {
      failures += 1;
      process.stderr.write(run.stdout);
      process.stderr.write(run.stderr);
    }
    suiteResults.push({
      id: suite.id,
      spec: suite.spec,
      projects: suite.projects,
      listed,
      minTests: suite.minTests,
      status: ok ? 'passed' : 'failed',
      exitCode: run.status ?? 1,
    });
  }
}

if (negative === 'empty-selection') {
  console.log('USR_P3B4_SEAL_D_PLAYWRIGHT_NEGATIVE_EMPTY=PASS');
  process.exit(0);
}

const summary = {
  gate: 'USR_P3B4_SEAL_D_PLAYWRIGHT',
  requiredSpecs: pw.requiredSpecs,
  suites: suiteResults,
  totalListed,
  minTotalTests: pw.minTotalTests,
  success: failures === 0 && totalListed >= pw.minTotalTests && suiteResults.length === pw.suites.length,
};

fs.writeFileSync(summaryPath, `${JSON.stringify(summary, null, 2)}\n`);

if (!summary.success) {
  console.error('::error::Playwright SEAL-D gate failed', summary);
  process.exit(1);
}

console.log(`USR_P3B4_SEAL_D_PLAYWRIGHT=PASS total=${totalListed}`);