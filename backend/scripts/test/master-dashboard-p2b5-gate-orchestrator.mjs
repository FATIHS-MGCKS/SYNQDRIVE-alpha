#!/usr/bin/env node
/**
 * Single execution authority for Master Dashboard P2B.5 mandatory gates.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../../..');
const MANIFEST_PATH = path.join(REPO_ROOT, 'backend/scripts/test/master-dashboard-p2b5-gate-suite-manifest.json');
const WORKFLOW_PATH = path.join(REPO_ROOT, '.github/workflows/master-dashboard-certification.yml');

const evidenceUrl = pathToFileURL(path.join(__dirname, 'master-dashboard-p2b5-gate-evidence.mjs')).href;
const {
  gitHeadSha,
  parseTestCounts,
  parseJestJsonReport,
  parseVitestJsonReport,
  parsePlaywrightJsonReport,
  writeGateEvidence,
  readGateEvidenceFiles,
  p2aEvidenceDir,
  assertEvidenceComplete,
} = await import(evidenceUrl);

const DEFAULT_EVIDENCE_DIR =
  process.env.MASTER_DASHBOARD_P2B5_EVIDENCE_DIR ||
  path.join(REPO_ROOT, 'master-dashboard-p2b5-cert-evidence');

class ValidationError extends Error {}

function fail(msg) {
  console.error(`[p2b5-gate-orchestrator] FAIL: ${msg}`);
  process.exit(1);
}

export function loadManifest(manifestPath = MANIFEST_PATH) {
  if (!fs.existsSync(manifestPath)) fail(`missing manifest: ${manifestPath}`);
  return JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
}

export function validateManifestStructure(manifest, { throwOnly = false } = {}) {
  const report = (msg) => {
    if (throwOnly) throw new ValidationError(msg);
    fail(msg);
  };
  try {
    if (manifest.schemaVersion !== 2) report('schemaVersion must be 2');
    const gates = manifest.mandatoryGates;
    if (!Array.isArray(gates) || gates.length === 0) report('mandatoryGates must be non-empty');
    const ids = new Set();
    for (const gate of gates) {
      if (!gate.id) report('gate missing id');
      if (ids.has(gate.id)) report(`duplicate gate id: ${gate.id}`);
      ids.add(gate.id);
      if (gate.continueOnError || gate.allowSkip) report(`gate ${gate.id} must not allow skip or continue-on-error`);
      if (!gate.npmScript && !gate.shell) report(`gate ${gate.id} needs npmScript or shell`);
      if (gate.npmScript) {
        const wd = gate.workingDirectory === 'frontend' ? 'frontend' : 'backend';
        const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, wd, 'package.json'), 'utf8'));
        if (!pkg.scripts?.[gate.npmScript]) report(`gate ${gate.id}: missing npm script ${gate.npmScript} in ${wd}`);
      }
    }
    if (!manifest.aggregateGate?.ciJob) report('aggregateGate.ciJob required');
    const requiredJobs = manifest.aggregateGate.requiresJobs ?? [];
    if (requiredJobs.length === 0) report('aggregateGate.requiresJobs must be non-empty');
    for (const job of requiredJobs) {
      if (!job) report('empty job name in requiresJobs');
    }
    if (!manifest.expectedPlaywrightCases || !manifest.expectedScreenshotManifest) {
      report('expectedPlaywrightCases and expectedScreenshotManifest required');
    }
    return { gateIds: [...ids], requiredJobs };
  } catch (e) {
    if (e instanceof ValidationError) throw e;
    throw e;
  }
}

function extractYamlJobNeeds(workflow, jobName) {
  const jobRe = new RegExp(`\\n\\s+${jobName}:\\s*\\n([\\s\\S]*?)(?=\\n\\s{2}\\w|\\.\\.\\.|$)`);
  const block = workflow.match(jobRe)?.[1] ?? '';
  const inline = block.match(/needs:\s*\[([^\]]+)\]/);
  if (inline) {
    return inline[1].split(',').map((s) => s.trim().replace(/['"]/g, '')).filter(Boolean);
  }
  const scalar = block.match(/^\s+needs:\s+([A-Za-z0-9_-]+)\s*$/m);
  if (scalar) {
    return [scalar[1]];
  }
  const needsBlock = block.match(/needs:\s*\n((?:\s+-\s+[\w-]+\n)+)/);
  if (!needsBlock) return [];
  return [...needsBlock[1].matchAll(/-\s+([\w-]+)/g)].map((m) => m[1]);
}

export function assertWorkflowParity(manifest, workflowPath = WORKFLOW_PATH) {
  if (!fs.existsSync(workflowPath)) fail(`missing workflow: ${workflowPath}`);
  const workflow = fs.readFileSync(workflowPath, 'utf8');
  const jobBlocks = workflow.split(/\n  [a-z][\w-]+:\n/);
  for (const block of jobBlocks) {
    if (/^\s+continue-on-error:\s*true/m.test(block) && !block.includes('download-artifact')) {
      fail('workflow job must not set continue-on-error: true');
    }
  }
  for (const gate of manifest.mandatoryGates) {
    const marker = `master-dashboard-p2b5-exec-gate.sh ${gate.id}`;
    if (!workflow.includes(marker)) {
      fail(`workflow missing exec-gate invocation for ${gate.id}`);
    }
  }
  for (const job of manifest.aggregateGate.requiresJobs) {
    if (!workflow.includes(`${job}:`)) {
      fail(`workflow missing required job: ${job}`);
    }
  }
  const ciNeeds = extractYamlJobNeeds(workflow, manifest.aggregateGate.ciJob);
  for (const job of manifest.aggregateGate.requiresJobs) {
    if (!ciNeeds.includes(job)) {
      fail(`aggregate ${manifest.aggregateGate.ciJob} missing needs dependency: ${job}`);
    }
  }
  const execJobNeeds = extractYamlJobNeeds(workflow, 'execution-authority');
  if (!execJobNeeds.includes('install-lockfile')) {
    fail('execution-authority must need install-lockfile');
  }
  return true;
}

function runDisposableGuard() {
  const guard = path.join(REPO_ROOT, 'backend/scripts/test/master-dashboard-p2b5-disposable-infra-guard.sh');
  const guardRun = spawnSync('bash', [guard], { cwd: REPO_ROOT, encoding: 'utf8', env: process.env });
  return guardRun;
}

export function runGate(gateId, manifest = loadManifest(), options = {}) {
  const evidenceDir = options.evidenceDir ?? DEFAULT_EVIDENCE_DIR;
  const testedCodeSha = options.testedCodeSha ?? gitHeadSha(REPO_ROOT);
  const gate = manifest.mandatoryGates.find((g) => g.id === gateId);
  if (!gate) fail(`unknown gate id: ${gateId}`);

  if (gate.requiresDisposableInfraGuard !== false) {
    const guardRun = runDisposableGuard();
    if (guardRun.status !== 0) process.exit(guardRun.status ?? 1);
  }

  const startedAt = new Date().toISOString();
  const reportsDir = path.join(evidenceDir, 'reports');
  fs.mkdirSync(reportsDir, { recursive: true });
  const structuredReportPath = path.join(reportsDir, `${gateId}.structured.json`);

  let run;
  if (gate.shell) {
    run = spawnSync('bash', ['-c', gate.shell], { cwd: REPO_ROOT, encoding: 'utf8', env: process.env });
  } else {
    const wd = gate.workingDirectory === 'frontend' ? 'frontend' : 'backend';
    run = spawnSync('npm', ['run', gate.npmScript, '--', '--json', '--outputFile', structuredReportPath], {
      cwd: path.join(REPO_ROOT, wd),
      encoding: 'utf8',
      env: process.env,
      maxBuffer: 64 * 1024 * 1024,
    });
  }
  const finishedAt = new Date().toISOString();

  let counts = parseTestCounts(run.stdout ?? '', run.stderr ?? '');
  let resolvedStructuredReportPath = fs.existsSync(structuredReportPath) ? structuredReportPath : null;
  const reportCandidates = [
    structuredReportPath,
    path.join(reportsDir, `${gateId}.vitest.json`),
    path.join(reportsDir, `${gateId}.playwright.json`),
  ];
  for (const candidate of reportCandidates) {
    const jestJson = parseJestJsonReport(candidate);
    const vitestJson = parseVitestJsonReport(candidate);
    const playwrightJson = parsePlaywrightJsonReport(candidate);
    const structured = jestJson ?? vitestJson ?? playwrightJson;
    if (structured) {
      counts = structured;
      resolvedStructuredReportPath = candidate;
      break;
    }
  }

  const record = {
    gateId,
    testedCodeSha,
    executionIdentity: `${testedCodeSha}:${gateId}:${startedAt}`,
    startedAt,
    finishedAt,
    exitStatus: run.status ?? 1,
    command: gate.shell ? 'shell' : `npm run ${gate.npmScript}`,
    workingDirectory: gate.workingDirectory ?? 'backend',
    counts,
    structuredReportPath: resolvedStructuredReportPath,
    stdoutTail: (run.stdout ?? '').slice(-8000),
    stderrTail: (run.stderr ?? '').slice(-8000),
    artifactPaths: [],
  };

  if (gate.id === 'GATE_PLAYWRIGHT_P2A') {
    const p2aDir = p2aEvidenceDir(REPO_ROOT, { evidenceDir });
    const manifestPath = path.join(p2aDir, 'screenshot-manifest.json');
    record.artifactPaths.push(manifestPath);
    record.p2aEvidenceDir = p2aDir;
    if (fs.existsSync(manifestPath)) {
      const rows = JSON.parse(fs.readFileSync(manifestPath, 'utf8')).rows ?? [];
      record.screenshotManifest = {
        ok: rows.length === manifest.expectedScreenshotManifest,
        manifestEntries: rows.length,
        manifestPath,
      };
      for (const row of rows) {
        const p = row.screenshotPath ?? row.path;
        if (p) record.artifactPaths.push(p);
      }
    }
  }

  if (options.recordEvidence !== false) {
    writeGateEvidence(evidenceDir, record);
  }

  if (run.status !== 0) {
    if (run.stdout) process.stderr.write(run.stdout);
    if (run.stderr) process.stderr.write(run.stderr);
    console.error(`[p2b5-gate-orchestrator] gate ${gateId} failed exit=${run.status ?? 1}`);
    process.exit(run.status ?? 1);
  }
  return record;
}

export function runLocalCertificationGates(manifest = loadManifest()) {
  const evidenceDir = DEFAULT_EVIDENCE_DIR;
  fs.mkdirSync(evidenceDir, { recursive: true });
  validateManifestStructure(manifest);
  const testedCodeSha = gitHeadSha(REPO_ROOT);
  console.log(`[p2b5-gate-orchestrator] testedCodeSha=${testedCodeSha}`);
  const executed = [];
  for (const gate of manifest.mandatoryGates) {
    if (gate.localCertification === false) {
      console.log(`[p2b5-gate-orchestrator] SKIP local (CI-only): ${gate.id}`);
      continue;
    }
    console.log(`[p2b5-gate-orchestrator] ==> ${gate.id}`);
    runGate(gate.id, manifest, { evidenceDir, testedCodeSha });
    executed.push(gate.id);
  }
  assertEvidenceComplete({
    repoRoot: REPO_ROOT,
    outDir: evidenceDir,
    mandatoryGateIds: executed,
    testedCodeSha,
    expectedPlaywrightCases: manifest.expectedPlaywrightCases,
    expectedScreenshotManifest: manifest.expectedScreenshotManifest,
    p2aDir: p2aEvidenceDir(REPO_ROOT, { evidenceDir }),
  });
  console.log('[p2b5-gate-orchestrator] ALL_LOCAL_MANDATORY_GATES_PASS');
}

function main() {
  const args = process.argv.slice(2);
  const cmd = args[0];
  if (cmd === '--validate') {
    const manifest = loadManifest(args.includes('--manifest') ? args[args.indexOf('--manifest') + 1] : MANIFEST_PATH);
    validateManifestStructure(manifest);
    assertWorkflowParity(manifest);
    console.log('MANIFEST_AND_WORKFLOW_PARITY_OK');
    return;
  }
  if (cmd === '--validate-evidence' && args[1]) {
    const outDir = path.resolve(args[1]);
    const manifest = loadManifest();
    const testedCodeSha = gitHeadSha(REPO_ROOT);
    assertEvidenceComplete({
      repoRoot: REPO_ROOT,
      outDir,
      mandatoryGateIds: manifest.mandatoryGates.map((g) => g.id),
      testedCodeSha,
      expectedPlaywrightCases: manifest.expectedPlaywrightCases,
      expectedScreenshotManifest: manifest.expectedScreenshotManifest,
      p2aDir: p2aEvidenceDir(REPO_ROOT, { evidenceDir: outDir }),
    });
    console.log('EVIDENCE_COMPLETE_OK');
    return;
  }
  if (cmd === '--run-local') {
    runLocalCertificationGates();
    return;
  }
  if (cmd === '--gate' && args[1]) {
    runGate(args[1]);
    return;
  }
  if (cmd === '--write-evidence' && args[1]) {
    const outDir = path.resolve(args[1]);
    const manifest = loadManifest();
    validateManifestStructure(manifest);
    const testedCodeSha = gitHeadSha(REPO_ROOT);
    const records = readGateEvidenceFiles(outDir);
    if (records.length === 0) {
      fail('no per-gate evidence records; run gates with evidence recording first');
    }
    const gateIds = records.map((r) => r.gateId);
    assertEvidenceComplete({
      repoRoot: REPO_ROOT,
      outDir,
      mandatoryGateIds: gateIds,
      testedCodeSha,
      expectedPlaywrightCases: manifest.expectedPlaywrightCases,
      expectedScreenshotManifest: manifest.expectedScreenshotManifest,
    });
    console.log(`EVIDENCE_WRITTEN=${outDir}/certification-evidence.json`);
    return;
  }
  if (cmd === '--negative-self-test') {
    const tmp = fs.mkdtempSync(path.join(REPO_ROOT, 'tmp-p2b5-neg-'));
    try {
      const badEmpty = path.join(tmp, 'empty.json');
      fs.writeFileSync(
        badEmpty,
        JSON.stringify({
          schemaVersion: 2,
          mandatoryGates: [],
          aggregateGate: { ciJob: 'ci-gate', requiresJobs: ['x'] },
          expectedPlaywrightCases: 67,
          expectedScreenshotManifest: 64,
        }),
      );
      const self = path.join(__dirname, 'master-dashboard-p2b5-gate-orchestrator.mjs');
      const empty = spawnSync('node', [self, '--validate', '--manifest', badEmpty], {
        cwd: REPO_ROOT,
        encoding: 'utf8',
      });
      if (empty.status === 0) fail('expected empty manifest rejection');
      const dup = path.join(tmp, 'dup.json');
      fs.writeFileSync(
        dup,
        JSON.stringify({
          schemaVersion: 2,
          mandatoryGates: [
            { id: 'GATE_A', shell: 'true' },
            { id: 'GATE_A', shell: 'true' },
          ],
          aggregateGate: { ciJob: 'ci-gate', requiresJobs: ['x'] },
          expectedPlaywrightCases: 67,
          expectedScreenshotManifest: 64,
        }),
      );
      const dupRun = spawnSync('node', [self, '--validate', '--manifest', dup], {
        cwd: REPO_ROOT,
        encoding: 'utf8',
      });
      if (dupRun.status === 0) fail('expected duplicate id rejection');
      console.log('NEGATIVE_SELF_TEST_PASS');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
    return;
  }
  fail(`unknown command: ${cmd ?? '(none)'}`);
}

main();