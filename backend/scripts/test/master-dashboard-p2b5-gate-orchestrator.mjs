#!/usr/bin/env node
/**
 * Single execution authority for Master Dashboard P2B.5 mandatory gates.
 * Used by local certification, per-gate CI steps, workflow parity validation, and negative self-tests.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../../..');
const MANIFEST_PATH = path.join(REPO_ROOT, 'backend/scripts/test/master-dashboard-p2b5-gate-suite-manifest.json');
const WORKFLOW_PATH = path.join(REPO_ROOT, '.github/workflows/master-dashboard-certification.yml');

function fail(msg) {
  console.error(`[p2b5-gate-orchestrator] FAIL: ${msg}`);
  process.exit(1);
}

export function loadManifest(manifestPath = MANIFEST_PATH) {
  if (!fs.existsSync(manifestPath)) fail(`missing manifest: ${manifestPath}`);
  return JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
}

export function validateManifestStructure(manifest) {
  if (manifest.schemaVersion !== 2) fail('schemaVersion must be 2');
  const gates = manifest.mandatoryGates;
  if (!Array.isArray(gates) || gates.length === 0) fail('mandatoryGates must be non-empty');
  const ids = new Set();
  for (const gate of gates) {
    if (!gate.id) fail('gate missing id');
    if (ids.has(gate.id)) fail(`duplicate gate id: ${gate.id}`);
    ids.add(gate.id);
    if (gate.continueOnError || gate.allowSkip) fail(`gate ${gate.id} must not allow skip or continue-on-error`);
    if (!gate.npmScript && !gate.shell) fail(`gate ${gate.id} needs npmScript or shell`);
    if (gate.npmScript) {
      const wd = gate.workingDirectory === 'frontend' ? 'frontend' : 'backend';
      const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, wd, 'package.json'), 'utf8'));
      if (!pkg.scripts?.[gate.npmScript]) fail(`gate ${gate.id}: missing npm script ${gate.npmScript} in ${wd}`);
    }
  }
  if (!manifest.aggregateGate?.ciJob) fail('aggregateGate.ciJob required');
  const requiredJobs = manifest.aggregateGate.requiresJobs ?? [];
  if (requiredJobs.length === 0) fail('aggregateGate.requiresJobs must be non-empty');
  for (const job of requiredJobs) {
    if (!job) fail('empty job name in requiresJobs');
  }
  if (!manifest.expectedPlaywrightCases || !manifest.expectedScreenshotManifest) {
    fail('expectedPlaywrightCases and expectedScreenshotManifest required');
  }
  return { gateIds: [...ids], requiredJobs };
}

export function assertWorkflowParity(manifest, workflowPath = WORKFLOW_PATH) {
  if (!fs.existsSync(workflowPath)) fail(`missing workflow: ${workflowPath}`);
  const workflow = fs.readFileSync(workflowPath, 'utf8');
  for (const gate of manifest.mandatoryGates) {
    const marker = `master-dashboard-p2b5-exec-gate.sh ${gate.id}`;
    if (!workflow.includes(marker)) {
      fail(`workflow missing exec-gate invocation for ${gate.id}`);
    }
  }
  for (const job of manifest.aggregateGate.requiresJobs) {
    const jobPattern = new RegExp(`\\n\\s+${job}:\\s*\\n`);
    if (!jobPattern.test(workflow) && !workflow.includes(`${job}:`)) {
      fail(`workflow missing required job: ${job}`);
    }
  }
  if (!workflow.includes(`${manifest.aggregateGate.ciJob}:`)) {
    fail(`workflow missing aggregate job ${manifest.aggregateGate.ciJob}`);
  }
  return true;
}

export function runGate(gateId, manifest = loadManifest()) {
  const gate = manifest.mandatoryGates.find((g) => g.id === gateId);
  if (!gate) fail(`unknown gate id: ${gateId}`);
  const guard = path.join(REPO_ROOT, 'backend/scripts/test/master-dashboard-p2b5-disposable-infra-guard.sh');
  if (gate.requiresDisposableInfraGuard !== false) {
    const guardRun = spawnSync('bash', [guard], { cwd: REPO_ROOT, stdio: 'inherit', env: process.env });
    if (guardRun.status !== 0) process.exit(guardRun.status ?? 1);
  }
  if (gate.shell) {
    const run = spawnSync('bash', ['-c', gate.shell], { cwd: REPO_ROOT, stdio: 'inherit', env: process.env });
    if (run.status !== 0) process.exit(run.status ?? 1);
    return;
  }
  const wd = gate.workingDirectory === 'frontend' ? 'frontend' : 'backend';
  const run = spawnSync('npm', ['run', gate.npmScript], {
    cwd: path.join(REPO_ROOT, wd),
    stdio: 'inherit',
    env: process.env,
  });
  if (run.status !== 0) process.exit(run.status ?? 1);
}

export function runLocalCertificationGates(manifest = loadManifest()) {
  validateManifestStructure(manifest);
  const sha = spawnSync('git', ['-C', REPO_ROOT, 'rev-parse', 'HEAD'], { encoding: 'utf8' });
  const testedSha = (sha.stdout ?? '').trim() || 'unknown';
  console.log(`[p2b5-gate-orchestrator] testedCodeSha=${testedSha}`);
  for (const gate of manifest.mandatoryGates) {
    if (gate.localCertification === false) {
      console.log(`[p2b5-gate-orchestrator] SKIP local (CI-only): ${gate.id}`);
      continue;
    }
    console.log(`[p2b5-gate-orchestrator] ==> ${gate.id}`);
    runGate(gate.id, manifest);
  }
  console.log('[p2b5-gate-orchestrator] ALL_LOCAL_MANDATORY_GATES_PASS');
}

function writeEvidence(outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const manifest = loadManifest();
  validateManifestStructure(manifest);
  const payload = {
    testedCodeSha: spawnSync('git', ['-C', REPO_ROOT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout?.trim(),
    manifestPath: path.relative(REPO_ROOT, MANIFEST_PATH),
    gateIds: manifest.mandatoryGates.map((g) => g.id),
    expectedPlaywrightCases: manifest.expectedPlaywrightCases,
    expectedScreenshotManifest: manifest.expectedScreenshotManifest,
    recordedAt: new Date().toISOString(),
  };
  fs.writeFileSync(path.join(outDir, 'certification-evidence.json'), `${JSON.stringify(payload, null, 2)}\n`);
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
  if (cmd === '--run-local') {
    runLocalCertificationGates();
    return;
  }
  if (cmd === '--gate' && args[1]) {
    runGate(args[1]);
    return;
  }
  if (cmd === '--write-evidence' && args[1]) {
    writeEvidence(path.resolve(args[1]));
    return;
  }
  if (cmd === '--negative-self-test') {
    const tmp = fs.mkdtempSync(path.join(REPO_ROOT, 'tmp-p2b5-neg-'));
    try {
      const badEmpty = path.join(tmp, 'empty.json');
      fs.writeFileSync(badEmpty, JSON.stringify({ schemaVersion: 2, mandatoryGates: [] }));
      try {
        validateManifestStructure(JSON.parse(fs.readFileSync(badEmpty, 'utf8')));
        fail('expected empty manifest rejection');
      } catch {
        /* expected */
      }
      const dup = {
        schemaVersion: 2,
        mandatoryGates: [
          { id: 'A', npmScript: 'test' },
          { id: 'A', npmScript: 'test' },
        ],
        aggregateGate: { ciJob: 'ci-gate', requiresJobs: ['x'] },
        expectedPlaywrightCases: 67,
        expectedScreenshotManifest: 64,
      };
      try {
        validateManifestStructure(dup);
        fail('expected duplicate id rejection');
      } catch {
        /* expected */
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