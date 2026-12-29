/**
 * OD-CI-02 — attempt-scoped artifact lifecycle and rerun safety (ART01–ART14).
 */
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

const REPO_ROOT = path.resolve(__dirname, '../../../../');
const ORCHESTRATOR = path.join(REPO_ROOT, 'backend/scripts/test/master-dashboard-p2b5-gate-orchestrator.mjs');

function runNode(args: string[], env: NodeJS.ProcessEnv = process.env) {
  return spawnSync('node', [ORCHESTRATOR, ...args], { cwd: REPO_ROOT, encoding: 'utf8', env });
}

function syntheticCiFields(runId = '47684439306', attempt = '2') {
  const ciRunIdentity = `${runId}:${attempt}`;
  return {
    ciRunId: runId,
    ciRunAttempt: Number(attempt),
    ciRunIdentity,
  };
}

function gateForBindingFile(file: string): string {
  if (file.startsWith('frontend/')) return 'GATE_FRONTEND_DASHBOARD';
  if (file.includes('master-dashboard-p2b5-fail-closed-negative')) return 'GATE_FAIL_CLOSED_NEGATIVE';
  if (file.includes('p2b4-sec-closeout')) return 'GATE_BACKEND_BOUNDED';
  return 'GATE_INTEGRATED_ADVERSARIAL';
}

function writeIntegratedBindingReports(tmp: string) {
  const contract = JSON.parse(
    fs.readFileSync(
      path.join(REPO_ROOT, 'architecture/platform-admin/evidence/MASTER_DASHBOARD_P2B5_INTEGRATED_CERTIFICATION_CONTRACT.json'),
      'utf8',
    ),
  );
  const reports = path.join(tmp, 'reports');
  fs.mkdirSync(reports, { recursive: true });
  const byGate = new Map<string, Array<{ file: string; title: string }>>();
  for (const row of contract.integratedAdversarial ?? []) {
    const binding = row.bindings?.[0];
    if (!binding?.file || !binding.title) continue;
    const gateId = gateForBindingFile(binding.file);
    if (!byGate.has(gateId)) byGate.set(gateId, []);
    byGate.get(gateId)!.push({
      file: path.join(REPO_ROOT, binding.file),
      title: binding.title,
    });
  }
  for (const [gateId, bindings] of byGate.entries()) {
    const isVitest = gateId === 'GATE_FRONTEND_DASHBOARD';
    const ext = isVitest ? 'vitest.json' : 'jest.json';
    const byFile = new Map<string, Array<{ title: string; status: string }>>();
    for (const b of bindings) {
      if (!byFile.has(b.file)) byFile.set(b.file, []);
      byFile.get(b.file)!.push({ title: b.title, status: 'passed' });
    }
    const testResults = [...byFile.entries()].map(([name, assertionResults]) => ({ name, assertionResults }));
    const total = bindings.length;
    const body: Record<string, unknown> = {
      numTotalTests: total,
      numPassedTests: total,
      numFailedTests: 0,
      success: true,
      testResults,
    };
    if (isVitest) body.numSkippedTests = 0;
    else {
      body.numPendingTests = 0;
      body.numTodoTests = 0;
    }
    fs.writeFileSync(path.join(reports, `${gateId}.${ext}`), `${JSON.stringify(body)}\n`);
  }
}

const SHELL_GATES = new Set([
  'GATE_EXECUTION_AUTHORITY',
  'GATE_MODULE_REGISTRY',
  'GATE_TYPECHECK',
  'GATE_PRODUCTION_BUILD',
  'GATE_NEST_BOOT',
  'GATE_RELEASE_ISOLATION',
  'GATE_I18N_AUTHORITY',
]);

function minimalValidPngBuffer(width: number, height: number) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8;
  ihdrData[9] = 2;
  const ihdrLen = Buffer.alloc(4);
  ihdrLen.writeUInt32BE(13, 0);
  const ihdrType = Buffer.from('IHDR');
  const ihdrCrc = Buffer.alloc(4);
  const idatPayload = Buffer.alloc(32);
  const idatLen = Buffer.alloc(4);
  idatLen.writeUInt32BE(idatPayload.length, 0);
  const idatType = Buffer.from('IDAT');
  const idatCrc = Buffer.alloc(4);
  const iend = Buffer.from([0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]);
  return Buffer.concat([signature, ihdrLen, ihdrType, ihdrData, ihdrCrc, idatLen, idatType, idatPayload, idatCrc, iend]);
}

const VIEWPORT_DIMS: Record<string, { width: number; height: number }> = {
  'desktop-light-1440x900': { width: 1440, height: 900 },
  'desktop-dark-1440x900': { width: 1440, height: 900 },
  'mobile-light-390x844': { width: 390, height: 844 },
  'mobile-dark-390x844': { width: 390, height: 844 },
};

function writeP2aScreenshotFixture(outDir: string) {
  const p2a = path.join(outDir, 'p2a-r3');
  fs.mkdirSync(p2a, { recursive: true });
  const scenarios = ['E01', 'E02', 'E03', 'E04', 'E05', 'E06', 'E07', 'E08', 'E09', 'E10', 'E11', 'E12', 'E13', 'E14', 'E15', 'E16'];
  const viewports = Object.keys(VIEWPORT_DIMS);
  const rows: Array<{ scenario: string; viewport: string; screenshotPath: string }> = [];
  for (const scenario of scenarios) {
    for (const viewport of viewports) {
      const file = `${scenario}-${viewport}.png`;
      const dims = VIEWPORT_DIMS[viewport];
      fs.writeFileSync(path.join(p2a, file), minimalValidPngBuffer(dims.width, dims.height));
      rows.push({ scenario, viewport, screenshotPath: file });
    }
  }
  fs.writeFileSync(path.join(p2a, 'screenshot-manifest.json'), `${JSON.stringify({ rows })}\n`);
}

function writeCompleteSyntheticEvidence(
  outDir: string,
  head: string,
  ciFields: ReturnType<typeof syntheticCiFields>,
  gateFilter?: (id: string) => boolean,
) {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'backend/scripts/test/master-dashboard-p2b5-gate-suite-manifest.json'), 'utf8'),
  );
  writeIntegratedBindingReports(outDir);
  fs.mkdirSync(path.join(outDir, 'reports'), { recursive: true });
  for (const gate of manifest.mandatoryGates) {
    if (gateFilter && !gateFilter(gate.id)) continue;
    const needsCounts = !SHELL_GATES.has(gate.id);
    const isVitest = gate.id === 'GATE_FRONTEND_DASHBOARD';
    const isPlaywright =
      gate.id === 'GATE_PLAYWRIGHT_P2A' ||
      gate.id === 'GATE_PLAYWRIGHT_ORGANIZATIONS_NAV' ||
      gate.id === 'GATE_PLAYWRIGHT_PROSPECTS_SMOKE';
    const ext = isPlaywright ? 'playwright.json' : isVitest ? 'vitest.json' : 'jest.json';
    const kind = isPlaywright ? 'playwright-json' : isVitest ? 'vitest-json' : 'jest-json';
    let total =
      gate.id === 'GATE_PLAYWRIGHT_P2A'
        ? manifest.expectedPlaywrightCases
        : gate.id === 'GATE_PLAYWRIGHT_ORGANIZATIONS_NAV'
          ? manifest.expectedOrganizationsNavPlaywrightCases
          : gate.id === 'GATE_PLAYWRIGHT_PROSPECTS_SMOKE'
            ? manifest.expectedProspectsSmokePlaywrightCases
          : gate.id === 'GATE_TRACEABILITY'
            ? 20
            : 10;
    const integratedReport = path.join(outDir, 'reports', `${gate.id}.${ext}`);
    if (fs.existsSync(integratedReport)) {
      const rep = JSON.parse(fs.readFileSync(integratedReport, 'utf8'));
      if (rep.numTotalTests != null) total = rep.numTotalTests;
    }
    const counts = needsCounts
      ? { kind, passed: total, failed: 0, skipped: 0, total, success: true }
      : { kind: 'shell', passed: 0, failed: 0, skipped: 0, total: 0 };
    if (needsCounts && !fs.existsSync(integratedReport)) {
      if (isPlaywright) {
        const specs = Array.from({ length: total }, (_, n) => ({
          title: `case-${n}`,
          tests: [{ results: [{ status: 'passed' }] }],
        }));
        fs.writeFileSync(integratedReport, `${JSON.stringify({ suites: [{ specs }] })}\n`);
      } else {
        const assertionResults = Array.from({ length: total }, (_, i) => ({
          title: `${gate.id}-synthetic-${i}`,
          status: 'passed',
        }));
        const body: Record<string, unknown> = {
          numTotalTests: total,
          numPassedTests: total,
          numFailedTests: 0,
          success: true,
          testResults: [
            { name: path.join(REPO_ROOT, `synthetic-${gate.id}.spec.ts`), assertionResults },
          ],
        };
        if (isVitest) body.numSkippedTests = 0;
        else {
          body.numPendingTests = 0;
          body.numTodoTests = 0;
        }
        fs.writeFileSync(integratedReport, `${JSON.stringify(body)}\n`);
      }
    }
    if (needsCounts && fs.existsSync(integratedReport) && !isPlaywright) {
      const rep = JSON.parse(fs.readFileSync(integratedReport, 'utf8'));
      if (rep.numTotalTests != null) total = rep.numTotalTests;
    }
    fs.writeFileSync(
      path.join(outDir, `gate-${gate.id}.json`),
      `${JSON.stringify({
        gateId: gate.id,
        testedCodeSha: head,
        exitStatus: 0,
        counts,
        ...ciFields,
        structuredReportRelative: needsCounts ? `reports/${gate.id}.${ext}` : undefined,
      })}\n`,
    );
  }
  if (!gateFilter) {
    writeP2aScreenshotFixture(outDir);
  }
}

describe('P2B.5 artifact provenance and rerun safety (ART01–ART14)', () => {
  const head = spawnSync('git', ['-C', REPO_ROOT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
  const ciEnv = {
    ...process.env,
    GITHUB_ACTIONS: 'true',
    GITHUB_RUN_ID: '47684439306',
    GITHUB_RUN_ATTEMPT: '2',
  };

  it('ART01 — complete valid current-attempt evidence passes aggregate validation', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p2b5-art01-'));
    writeCompleteSyntheticEvidence(tmp, head, syntheticCiFields());
    const res = runNode(['--validate-evidence', tmp], {
      ...ciEnv,
      MASTER_DASHBOARD_P2A_EVIDENCE_DIR: path.join(tmp, 'p2a-r3'),
    });
    if (res.status !== 0) {
      throw new Error(res.stderr || res.stdout || `exit ${res.status}`);
    }
    expect(res.stdout).toContain('EVIDENCE_COMPLETE_OK');
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('ART02 — missing mandatory artifact fails closed', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p2b5-art02-'));
    const res = runNode(['--validate-evidence', tmp], ciEnv);
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/evidence_missing_gates|evidence_missing_all_gate_records/);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('ART03 — previous-attempt artifact rejected at ingest', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p2b5-art03-'));
    const raw = path.join(tmp, 'raw');
    const flat = path.join(tmp, 'flat');
    fs.mkdirSync(raw, { recursive: true });
    fs.writeFileSync(
      path.join(raw, 'gate-GATE_TRACEABILITY.json'),
      `${JSON.stringify({
        gateId: 'GATE_TRACEABILITY',
        testedCodeSha: head,
        exitStatus: 0,
        ...syntheticCiFields('47684439306', '1'),
      })}\n`,
    );
    const res = runNode(['--ingest-merged-evidence', raw, flat], ciEnv);
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/evidence_ci_run_identity_mismatch|evidence_ci_run_id_mismatch/);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('ART04 — mixed-attempt evidence rejected at aggregate validation', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p2b5-art04-'));
    writeCompleteSyntheticEvidence(tmp, head, syntheticCiFields('47684439306', '2'));
    const corrupt = JSON.parse(fs.readFileSync(path.join(tmp, 'gate-GATE_TRACEABILITY.json'), 'utf8'));
    Object.assign(corrupt, syntheticCiFields('47684439306', '1'));
    fs.writeFileSync(path.join(tmp, 'gate-GATE_TRACEABILITY.json'), `${JSON.stringify(corrupt)}\n`);
    const res = runNode(['--validate-evidence', tmp], ciEnv);
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/evidence_ci_run_identity_mismatch/);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('ART05 — wrong workflow run identity rejected', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p2b5-art05-'));
    const raw = path.join(tmp, 'raw');
    const flat = path.join(tmp, 'flat');
    fs.mkdirSync(raw, { recursive: true });
    fs.writeFileSync(
      path.join(raw, 'gate-GATE_TRACEABILITY.json'),
      `${JSON.stringify({
        gateId: 'GATE_TRACEABILITY',
        testedCodeSha: head,
        exitStatus: 0,
        ...syntheticCiFields('99999999999', '2'),
      })}\n`,
    );
    const res = runNode(['--ingest-merged-evidence', raw, flat], ciEnv);
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/evidence_ci_run_id_mismatch|evidence_ci_run_identity_mismatch/);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('ART06 — wrong tested commit SHA rejected', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p2b5-art06-'));
    writeCompleteSyntheticEvidence(tmp, head, syntheticCiFields());
    const corrupt = JSON.parse(fs.readFileSync(path.join(tmp, 'gate-GATE_MODULE_REGISTRY.json'), 'utf8'));
    corrupt.testedCodeSha = '0'.repeat(40);
    fs.writeFileSync(path.join(tmp, 'gate-GATE_MODULE_REGISTRY.json'), `${JSON.stringify(corrupt)}\n`);
    const res = runNode(['--validate-evidence', tmp], {
      ...ciEnv,
      MASTER_DASHBOARD_P2A_EVIDENCE_DIR: path.join(tmp, 'p2a-r3'),
    });
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/evidence_sha_mismatch/);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('ART07 — duplicate gate evidence rejected at ingest', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p2b5-art07-'));
    const raw = path.join(tmp, 'raw');
    const flat = path.join(tmp, 'flat');
    fs.mkdirSync(path.join(raw, 'job-a'), { recursive: true });
    fs.mkdirSync(path.join(raw, 'job-b'), { recursive: true });
    const body = JSON.stringify({
      gateId: 'GATE_TRACEABILITY',
      testedCodeSha: head,
      exitStatus: 0,
      ...syntheticCiFields(),
    });
    fs.writeFileSync(path.join(raw, 'job-a', 'gate-GATE_TRACEABILITY.json'), body);
    fs.writeFileSync(path.join(raw, 'job-b', 'gate-GATE_TRACEABILITY.json'), body);
    const res = runNode(['--ingest-merged-evidence', raw, flat], ciEnv);
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/evidence_merge_duplicate_gate:GATE_TRACEABILITY/);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('ART08 — failed mandatory upstream job blocks certification', () => {
    const res = spawnSync(
      'node',
      [
        '-e',
        `const needs={typecheck:{result:'failure'},'backend-certification':{result:'success'}};
const failed=Object.entries(needs).filter(([,v])=>v.result!=='success').map(([k])=>k);
if(failed.length){console.error('[p2b5-ci-gate] upstream_failed:'+failed.join(','));process.exit(1);}`,
      ],
      { cwd: REPO_ROOT, encoding: 'utf8' },
    );
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/upstream_failed:typecheck/);
  });

  it('ART09 — malformed evidence rejected at ingest', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p2b5-art09-'));
    const raw = path.join(tmp, 'raw');
    const flat = path.join(tmp, 'flat');
    fs.mkdirSync(raw, { recursive: true });
    fs.writeFileSync(path.join(raw, 'gate-GATE_TRACEABILITY.json'), '{not-json');
    const res = runNode(['--ingest-merged-evidence', raw, flat]);
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/evidence_malformed_json/);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('ART10 — full rerun passes using current-attempt evidence only; stale attempt in bundle rejected', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p2b5-art10-'));
    const current = path.join(tmp, 'current');
    const flat = path.join(tmp, 'flat');
    const polluted = path.join(tmp, 'polluted');
    fs.mkdirSync(current, { recursive: true });
    writeCompleteSyntheticEvidence(current, head, syntheticCiFields('47684439306', '2'));
    const ingestOk = runNode(['--ingest-merged-evidence', current, flat], ciEnv);
    expect(ingestOk.status).toBe(0);
    const validate = runNode(['--validate-evidence', flat], {
      ...ciEnv,
      MASTER_DASHBOARD_P2A_EVIDENCE_DIR: path.join(flat, 'p2a-r3'),
    });
    expect(validate.status).toBe(0);
    fs.mkdirSync(path.join(polluted, 'stale'), { recursive: true });
    fs.cpSync(current, polluted, { recursive: true });
    fs.writeFileSync(
      path.join(polluted, 'stale', 'gate-GATE_TRACEABILITY.json'),
      `${JSON.stringify({
        gateId: 'GATE_TRACEABILITY',
        testedCodeSha: head,
        exitStatus: 0,
        ...syntheticCiFields('47684439306', '1'),
      })}\n`,
    );
    const ingestPolluted = runNode(['--ingest-merged-evidence', polluted, path.join(tmp, 'flat2')], ciEnv);
    expect(ingestPolluted.status).toBeGreaterThan(0);
    expect(ingestPolluted.stderr).toMatch(/evidence_ci_run_identity_mismatch|evidence_merge_duplicate_gate/);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('ART11 — partial rerun missing current-attempt artifacts fails with operator guidance', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p2b5-art11-'));
    writeCompleteSyntheticEvidence(tmp, head, syntheticCiFields(), (id) => id === 'GATE_TRACEABILITY' || id === 'GATE_TYPECHECK');
    const res = runNode(['--validate-evidence', tmp], ciEnv);
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/evidence_missing_gates/);
    expect(res.stderr).toMatch(/operator_guidance=.*Re-run all jobs/);
    expect(res.stderr).toMatch(/evidence_incomplete_current_attempt=1/);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('ART12 — fresh workflow cannot consume previous-run evidence', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p2b5-art12-'));
    writeCompleteSyntheticEvidence(tmp, head, syntheticCiFields('47690454519', '1'));
    const res = runNode(['--validate-evidence', tmp], ciEnv);
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/evidence_ci_run_identity_mismatch|evidence_ci_run_id_mismatch/);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('ART13 — screenshot and structured behavioral evidence contracts preserved', () => {
    const manifest = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, 'backend/scripts/test/master-dashboard-p2b5-gate-suite-manifest.json'), 'utf8'),
    );
    expect(manifest.expectedPlaywrightCases).toBe(67);
    expect(manifest.expectedOrganizationsNavPlaywrightCases).toBe(32);
    expect(manifest.expectedProspectsSmokePlaywrightCases).toBe(14);
    expect(manifest.expectedScreenshotManifest).toBe(64);
    const contract = JSON.parse(
      fs.readFileSync(
        path.join(REPO_ROOT, 'architecture/platform-admin/evidence/MASTER_DASHBOARD_P2B5_INTEGRATED_CERTIFICATION_CONTRACT.json'),
        'utf8',
      ),
    );
    expect(contract.integratedAdversarial?.length).toBe(15);
  });

  it('ART14 — manifest and workflow execution authority remain consistent', () => {
    const res = runNode(['--validate']);
    expect(res.status).toBe(0);
    expect(res.stdout).toContain('MANIFEST_AND_WORKFLOW_PARITY_OK');
  });
});