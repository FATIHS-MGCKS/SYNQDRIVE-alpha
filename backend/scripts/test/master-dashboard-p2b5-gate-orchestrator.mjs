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
  parseStructuredReportFile,
  GATES_WITHOUT_STRUCTURED_TEST_COUNTS,
  P2B5_EVIDENCE_UPLOAD_JOB_SLUGS,
  writeGateEvidence,
  readGateEvidenceFiles,
  ingestMergedEvidence,
  p2aEvidenceDir,
  assertEvidenceComplete,
} = await import(evidenceUrl);
const { structuredReportRelativeForRecord, toRepoRelativePath } = await import(
  pathToFileURL(path.join(__dirname, 'master-dashboard-p2b5-evidence-paths.mjs')).href
);
const { fileMatchesBinding } = await import(
  pathToFileURL(path.join(__dirname, 'master-dashboard-p2b5-structured-executions.mjs')).href
);
const { validatePngScreenshotFile } = await import(
  pathToFileURL(path.join(__dirname, 'master-dashboard-p2b5-png-evidence.mjs')).href
);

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
    if (!manifest.expectedOrganizationsNavPlaywrightCases) {
      report('expectedOrganizationsNavPlaywrightCases required');
    }
    if (!manifest.expectedProspectsSmokePlaywrightCases) {
      report('expectedProspectsSmokePlaywrightCases required');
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
  if (workflow.includes('name: master-dashboard-p2b5-gate-evidence')) {
    fail('workflow must not reuse immutable artifact name master-dashboard-p2b5-gate-evidence');
  }
  if (!workflow.includes('P2B5_EVIDENCE_ARTIFACT_SCOPE')) {
    fail('workflow must define env P2B5_EVIDENCE_ARTIFACT_SCOPE (run_id + run_attempt)');
  }
  if (
    !workflow.includes('pattern: p2b5-evidence-job-*-${{ env.P2B5_EVIDENCE_ARTIFACT_SCOPE }}') &&
    !workflow.includes('pattern: p2b5-evidence-job-*-run-${{ github.run_id }}-attempt-${{ github.run_attempt }}')
  ) {
    fail('ci-gate must download current-attempt artifacts only via P2B5_EVIDENCE_ARTIFACT_SCOPE pattern');
  }
  const uploadNames = [
    ...workflow.matchAll(/name:\s+p2b5-evidence-job-([\w-]+)-\$\{\{\s*env\.P2B5_EVIDENCE_ARTIFACT_SCOPE\s*\}\}/g),
  ];
  if (uploadNames.length < 10) {
    fail(`workflow must upload attempt-scoped p2b5-evidence-job-* artifacts (found ${uploadNames.length})`);
  }
  const slugs = uploadNames.map((m) => m[1]);
  const slugSet = new Set(slugs);
  if (slugSet.size !== slugs.length) {
    fail('workflow duplicate p2b5-evidence-job artifact upload names');
  }
  for (const slug of P2B5_EVIDENCE_UPLOAD_JOB_SLUGS) {
    if (!slugSet.has(slug)) {
      fail(`workflow missing attempt-scoped evidence upload for job slug: ${slug}`);
    }
  }
  if (workflow.match(/name:\s+p2b5-evidence-job-[\w-]+\s*$/m)) {
    fail('workflow must not upload legacy unscoped p2b5-evidence-job-* artifact names');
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
  const jestReportPath = path.join(reportsDir, `${gateId}.jest.json`);
  const vitestReportPath = path.join(reportsDir, `${gateId}.vitest.json`);
  const playwrightReportPath = path.join(reportsDir, `${gateId}.playwright.json`);

  let run;
  if (gate.shell) {
    run = spawnSync('bash', ['-c', gate.shell], { cwd: REPO_ROOT, encoding: 'utf8', env: process.env });
  } else {
    const wd = gate.workingDirectory === 'frontend' ? 'frontend' : 'backend';
    run = spawnSync('npm', ['run', gate.npmScript, '--', '--json', '--outputFile', jestReportPath], {
      cwd: path.join(REPO_ROOT, wd),
      encoding: 'utf8',
      env: process.env,
      maxBuffer: 64 * 1024 * 1024,
    });
  }
  const finishedAt = new Date().toISOString();

  let resolvedStructuredReportPath = null;
  let counts = { kind: 'unknown', passed: 0, failed: 0, skipped: 0, total: 0 };
  const reportCandidates = [jestReportPath, vitestReportPath, playwrightReportPath];
  for (const candidate of reportCandidates) {
    const structured = parseStructuredReportFile(candidate);
    if (structured) {
      counts = structured;
      resolvedStructuredReportPath = candidate;
      break;
    }
  }

  const ciRunId = process.env.GITHUB_RUN_ID ?? null;
  const ciRunAttempt = process.env.GITHUB_RUN_ATTEMPT ?? null;
  const ciRunIdentity =
    ciRunId != null && ciRunAttempt != null ? `${ciRunId}:${ciRunAttempt}` : process.env.CI ? 'ci:unknown' : 'local:0';

  const structuredReportRelative = resolvedStructuredReportPath
    ? structuredReportRelativeForRecord(REPO_ROOT, evidenceDir, resolvedStructuredReportPath)
    : null;

  const record = {
    gateId,
    testedCodeSha,
    ciRunId,
    ciRunAttempt,
    ciRunIdentity,
    executionIdentity: `${testedCodeSha}:${gateId}:${startedAt}`,
    startedAt,
    finishedAt,
    exitStatus: run.status ?? 1,
    command: gate.shell ? 'shell' : `npm run ${gate.npmScript}`,
    workingDirectory: gate.workingDirectory ?? 'backend',
    counts,
    structuredReportPath: resolvedStructuredReportPath,
    structuredReportRelative,
    stdoutTail: (run.stdout ?? '').slice(-8000),
    stderrTail: (run.stderr ?? '').slice(-8000),
    artifactPaths: [],
  };

  if (gate.id === 'GATE_PLAYWRIGHT_P2A') {
    const p2aDir = p2aEvidenceDir(REPO_ROOT, { evidenceDir });
    const manifestPath = path.join(p2aDir, 'screenshot-manifest.json');
    const manifestRel = toRepoRelativePath(REPO_ROOT, manifestPath);
    if (manifestRel) record.artifactPaths.push(manifestRel);
    record.p2aEvidenceDir = toRepoRelativePath(REPO_ROOT, p2aDir);
    if (fs.existsSync(manifestPath)) {
      const rows = JSON.parse(fs.readFileSync(manifestPath, 'utf8')).rows ?? [];
      record.screenshotManifest = {
        ok: rows.length === manifest.expectedScreenshotManifest,
        manifestEntries: rows.length,
        manifestPath: manifestRel,
      };
      for (const row of rows) {
        const p = row.screenshotPath ?? row.screenshotFile ?? row.path;
        if (p) {
          const relShot = path.basename(String(p));
          record.artifactPaths.push(
            toRepoRelativePath(REPO_ROOT, path.join(p2aDir, relShot)) ?? `master-dashboard-p2b5-cert-evidence/p2a-r3/${relShot}`,
          );
        }
      }
    }
  }

  if (options.recordEvidence !== false) {
    writeGateEvidence(evidenceDir, record);
  }

  if (!GATES_WITHOUT_STRUCTURED_TEST_COUNTS.has(gateId)) {
    if (counts.kind === 'unknown' || !resolvedStructuredReportPath) {
      console.error(`[p2b5-gate-orchestrator] gate ${gateId} missing structured test report`);
      process.exit(run.status === 0 ? 41 : run.status ?? 1);
    }
    if (!structuredReportRelative) {
      console.error(`[p2b5-gate-orchestrator] gate ${gateId} missing portable structuredReportRelative`);
      process.exit(41);
    }
  }

  if (run.status !== 0) {
    if (run.stdout) process.stderr.write(run.stdout);
    if (run.stderr) process.stderr.write(run.stderr);
    console.error(`[p2b5-gate-orchestrator] gate ${gateId} failed exit=${run.status ?? 1}`);
    process.exit(run.status ?? 1);
  }
  return record;
}

export function runFullLocalCertificationGates(manifest = loadManifest()) {
  const evidenceDir = DEFAULT_EVIDENCE_DIR;
  fs.mkdirSync(evidenceDir, { recursive: true });
  validateManifestStructure(manifest);
  const testedCodeSha = gitHeadSha(REPO_ROOT);
  console.log(`[p2b5-gate-orchestrator] FULL_LOCAL testedCodeSha=${testedCodeSha}`);
  for (const gate of manifest.mandatoryGates) {
    console.log(`[p2b5-gate-orchestrator] ==> ${gate.id}`);
    runGate(gate.id, manifest, { evidenceDir, testedCodeSha });
  }
  assertEvidenceComplete({
    repoRoot: REPO_ROOT,
    outDir: evidenceDir,
    mandatoryGateIds: manifest.mandatoryGates.map((g) => g.id),
    testedCodeSha,
    expectedPlaywrightCases: manifest.expectedPlaywrightCases,
    expectedOrganizationsNavPlaywrightCases: manifest.expectedOrganizationsNavPlaywrightCases,
    expectedProspectsSmokePlaywrightCases: manifest.expectedProspectsSmokePlaywrightCases,
    expectedScreenshotManifest: manifest.expectedScreenshotManifest,
    p2aDir: p2aEvidenceDir(REPO_ROOT, { evidenceDir }),
  });
  console.log('[p2b5-gate-orchestrator] ALL_FULL_LOCAL_MANDATORY_GATES_PASS');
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
    expectedOrganizationsNavPlaywrightCases: manifest.expectedOrganizationsNavPlaywrightCases,
    expectedProspectsSmokePlaywrightCases: manifest.expectedProspectsSmokePlaywrightCases,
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
  if (cmd === '--ingest-merged-evidence' && args[1] && args[2]) {
    const rawRoot = path.resolve(args[1]);
    const flatOut = path.resolve(args[2]);
    const { uniqueGates, outDir } = ingestMergedEvidence(rawRoot, flatOut);
    console.log(`EVIDENCE_INGEST_OK gates=${uniqueGates} out=${outDir}`);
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
  if (cmd === '--run-full-local') {
    runFullLocalCertificationGates();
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
      expectedOrganizationsNavPlaywrightCases: manifest.expectedOrganizationsNavPlaywrightCases,
    expectedProspectsSmokePlaywrightCases: manifest.expectedProspectsSmokePlaywrightCases,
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
          expectedOrganizationsNavPlaywrightCases: 32,
          expectedProspectsSmokePlaywrightCases: 14,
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
          expectedOrganizationsNavPlaywrightCases: 32,
          expectedProspectsSmokePlaywrightCases: 14,
          expectedScreenshotManifest: 64,
        }),
      );
      const dupRun = spawnSync('node', [self, '--validate', '--manifest', dup], {
        cwd: REPO_ROOT,
        encoding: 'utf8',
      });
      if (dupRun.status === 0) fail('expected duplicate id rejection');
      const binding = 'backend/src/synq/master-dashboard/master-dashboard-p2b5-fail-closed-negative.p2b5.spec.ts';
      const basenameOnly = 'master-dashboard-p2b5-fail-closed-negative.p2b5.spec.ts';
      if (fileMatchesBinding(basenameOnly, binding, REPO_ROOT)) {
        fail('fileMatchesBinding must require exact normalized path');
      }
      if (!fileMatchesBinding(path.join(REPO_ROOT, binding), binding, REPO_ROOT)) {
        fail('fileMatchesBinding must accept exact repo path');
      }
      const badSig = path.join(tmp, 'bad-sig.png');
      fs.writeFileSync(badSig, Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]));
      const badPng = validatePngScreenshotFile(badSig, 'E01-desktop-light-1440x900.png');
      if (badPng.ok) fail('expected invalid png rejection');
      const mergeRaw = path.join(tmp, 'merge-raw');
      const mergeOut = path.join(tmp, 'merge-out');
      fs.mkdirSync(path.join(mergeRaw, 'job-a'), { recursive: true });
      fs.mkdirSync(path.join(mergeRaw, 'job-b'), { recursive: true });
      const negRunId = String(process.env.GITHUB_RUN_ID ?? '47684439306');
      const negAttempt = String(process.env.GITHUB_RUN_ATTEMPT ?? '1');
      const gateBody = JSON.stringify({
        gateId: 'GATE_TRACEABILITY',
        exitStatus: 0,
        ciRunId: negRunId,
        ciRunAttempt: Number(negAttempt),
        ciRunIdentity: `${negRunId}:${negAttempt}`,
      });
      fs.writeFileSync(path.join(mergeRaw, 'job-a', 'gate-GATE_TRACEABILITY.json'), gateBody);
      fs.writeFileSync(path.join(mergeRaw, 'job-b', 'gate-GATE_TRACEABILITY.json'), gateBody);
      try {
        ingestMergedEvidence(mergeRaw, mergeOut);
        fail('expected merge duplicate gate rejection');
      } catch (e) {
        if (!String(e.message ?? e).includes('evidence_merge_duplicate_gate')) {
          fail(`unexpected merge error: ${e.message ?? e}`);
        }
      }
      console.log('NEGATIVE_SELF_TEST_PASS');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
    return;
  }
  fail(`unknown command: ${cmd ?? '(none)'}`);
}

main();