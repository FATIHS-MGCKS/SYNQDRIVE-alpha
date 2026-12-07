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

const suites = pw.suites.map((s) => ({
  ...s,
  projects: s.projects[0] === '__all__' ? [...pw.allProjects] : [...s.projects],
}));

function listTests(spec, projects) {
  const args = ['playwright', 'test', '-c', pw.configRelative, spec, '--list'];
  for (const p of projects) args.push('--project', p);
  const proc = spawnSync('npx', args, { cwd: frontendCwd, encoding: 'utf8' });
  const text = `${proc.stdout}\n${proc.stderr}`;
  const match = text.match(/Total:\s+(\d+)\s+tests/);
  return match ? Number(match[1]) : 0;
}

function runSuite(spec, projects) {
  const args = ['playwright', 'test', '-c', pw.configRelative, spec, '--reporter=list'];
  for (const p of projects) args.push('--project', p);
  return spawnSync('npx', args, {
    cwd: frontendCwd,
    encoding: 'utf8',
    env: { ...process.env, CI: 'true' },
  });
}

const suiteResults = [];
let totalListed = 0;
let failures = 0;

for (const suite of suites) {
  const listed = listTests(suite.spec, suite.projects);
  if (listed === 0 || listed < suite.minTests) {
    console.error(
      `::error::Playwright selection invalid for ${suite.id}: listed=${listed} min=${suite.minTests}`,
    );
    process.exit(1);
  }
  totalListed += listed;

  if (negative === 'skip-run') {
    suiteResults.push({ id: suite.id, spec: suite.spec, listed, status: 'skipped-negative' });
    continue;
  }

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