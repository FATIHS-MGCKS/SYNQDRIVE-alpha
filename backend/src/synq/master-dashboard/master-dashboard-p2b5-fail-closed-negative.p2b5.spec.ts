/**
 * FIX04 / INT15 — executable fail-closed proofs (not manifest declaration alone).
 */
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const REPO_ROOT = path.resolve(__dirname, '../../../../');
const ORCHESTRATOR = path.join(REPO_ROOT, 'backend/scripts/test/master-dashboard-p2b5-gate-orchestrator.mjs');
const EXEC_GATE = path.join(REPO_ROOT, 'backend/scripts/test/master-dashboard-p2b5-exec-gate.sh');
const GUARD = path.join(REPO_ROOT, 'backend/scripts/test/master-dashboard-p2b5-disposable-infra-guard.sh');

function runNode(args: string[]) {
  return spawnSync('node', [ORCHESTRATOR, ...args], { cwd: REPO_ROOT, encoding: 'utf8' });
}

function syntheticCiExecutionFields(identityOverride?: string) {
  const runId = process.env.GITHUB_RUN_ID ?? '99999999999';
  const attempt = process.env.GITHUB_RUN_ATTEMPT ?? '1';
  const ciRunIdentity = identityOverride ?? `${runId}:${attempt}`;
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
    if (isVitest) {
      body.numSkippedTests = 0;
    } else {
      body.numPendingTests = 0;
      body.numTodoTests = 0;
    }
    fs.writeFileSync(path.join(reports, `${gateId}.${ext}`), `${JSON.stringify(body)}\n`);
  }
}

type GateManifestCounts = {
  expectedPlaywrightCases?: number;
  expectedOrganizationsNavPlaywrightCases?: number;
  expectedProspectsSmokePlaywrightCases?: number;
};

function isPlaywrightCertGate(gateId: string): boolean {
  return (
    gateId === 'GATE_PLAYWRIGHT_P2A' ||
    gateId === 'GATE_PLAYWRIGHT_ORGANIZATIONS_NAV' ||
    gateId === 'GATE_PLAYWRIGHT_PROSPECTS_SMOKE'
  );
}

function playwrightCertGateCaseTotal(manifest: GateManifestCounts, gateId: string): number | null {
  if (gateId === 'GATE_PLAYWRIGHT_P2A') return manifest.expectedPlaywrightCases ?? 67;
  if (gateId === 'GATE_PLAYWRIGHT_ORGANIZATIONS_NAV') {
    return manifest.expectedOrganizationsNavPlaywrightCases ?? 32;
  }
  if (gateId === 'GATE_PLAYWRIGHT_PROSPECTS_SMOKE') {
    return manifest.expectedProspectsSmokePlaywrightCases ?? 14;
  }
  return null;
}

describe('P2B.5 fail-closed negative certification', () => {
  it('INT15 — rejects empty mandatory gate manifest', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p2b5-empty-'));
    const manifest = path.join(tmp, 'bad.json');
    fs.writeFileSync(
      manifest,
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
    const res = runNode(['--validate', '--manifest', manifest]);
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/mandatoryGates must be non-empty/);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('INT15 — rejects duplicate gate ids', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p2b5-dup-'));
    const manifest = path.join(tmp, 'bad.json');
    fs.writeFileSync(
      manifest,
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
    const res = runNode(['--validate', '--manifest', manifest]);
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/duplicate gate id/);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('INT15 — unknown gate id fails exec-gate with actionable error', () => {
    const res = spawnSync('bash', [EXEC_GATE, 'GATE_DOES_NOT_EXIST'], { cwd: REPO_ROOT, encoding: 'utf8' });
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/unknown gate id/);
  });

  it('INT15 — disposable infra guard rejects production DATABASE_URL host', () => {
    const res = spawnSync('bash', [GUARD], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      env: { ...process.env, DATABASE_URL: 'postgresql://u:p@app.synqdrive.eu:5432/synqdrive_ci_ephemeral' },
    });
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).not.toContain('postgresql://');
  });

  it('INT15 — disposable infra guard rejects reserved production database name on loopback', () => {
    const res = spawnSync('bash', [GUARD], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      env: {
        ...process.env,
        DATABASE_URL: 'postgresql://synqdrive:synqdrive@127.0.0.1:5432/synqdrive?schema=public',
      },
    });
    expect(res.status).toBeGreaterThan(0);
  });

  it('INT15 — evidence validation fails when mandatory gate records are missing', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p2b5-ev-'));
    const res = runNode(['--validate-evidence', tmp]);
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/evidence_missing_gates|evidence_missing_all_gate_records/);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('INT15 — evidence validation rejects SHA mismatch', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p2b5-ev-sha-'));
    const head = spawnSync('git', ['-C', REPO_ROOT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
    fs.writeFileSync(
      path.join(tmp, 'gate-GATE_TRACEABILITY.json'),
      `${JSON.stringify({
        gateId: 'GATE_TRACEABILITY',
        testedCodeSha: '0'.repeat(40),
        exitStatus: 0,
        counts: { kind: 'jest', passed: 20, failed: 0, skipped: 0, total: 20 },
      })}\n`,
    );
    const res = runNode(['--validate-evidence', tmp]);
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/evidence_missing_gates|evidence_sha_mismatch/);
    fs.rmSync(tmp, { recursive: true, force: true });
    expect(head.length).toBeGreaterThan(10);
  });

  it('INT15 — evidence validation rejects skipped mandatory tests', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p2b5-ev-skip-'));
    const manifest = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, 'backend/scripts/test/master-dashboard-p2b5-gate-suite-manifest.json'), 'utf8'),
    );
    const head = spawnSync('git', ['-C', REPO_ROOT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
    const contract = JSON.parse(
      fs.readFileSync(
        path.join(REPO_ROOT, 'architecture/platform-admin/evidence/MASTER_DASHBOARD_P2B5_INTEGRATED_CERTIFICATION_CONTRACT.json'),
        'utf8',
      ),
    );
    writeIntegratedBindingReports(tmp);
    for (const gate of manifest.mandatoryGates) {
      const needsCounts = ![
        'GATE_EXECUTION_AUTHORITY',
        'GATE_MODULE_REGISTRY',
        'GATE_TYPECHECK',
        'GATE_PRODUCTION_BUILD',
        'GATE_NEST_BOOT',
        'GATE_RELEASE_ISOLATION',
        'GATE_I18N_AUTHORITY',
      ].includes(gate.id);
      const pending = gate.id === 'GATE_TRACEABILITY' ? 2 : 0;
      const isVitest = gate.id === 'GATE_FRONTEND_DASHBOARD';
      const isPlaywright = isPlaywrightCertGate(gate.id);
      const pwTotal = playwrightCertGateCaseTotal(manifest, gate.id);
      const total =
        gate.id === 'GATE_TRACEABILITY' ? 12 : pwTotal != null ? pwTotal : 10;
      const passed = total - pending;
      const counts = needsCounts
        ? {
            kind: isPlaywright ? 'playwright-json' : isVitest ? 'vitest-json' : 'jest-json',
            passed,
            failed: 0,
            skipped: pending,
            total,
            success: true,
          }
        : { kind: 'shell', passed: 0, failed: 0, skipped: 0, total: 0 };
      const ext = isPlaywright ? 'playwright.json' : isVitest ? 'vitest.json' : 'jest.json';
      fs.writeFileSync(
        path.join(tmp, `gate-${gate.id}.json`),
        `${JSON.stringify({
          gateId: gate.id,
          testedCodeSha: head,
          exitStatus: 0,
          counts,
          ...syntheticCiExecutionFields(),
          structuredReportRelative: needsCounts ? `reports/${gate.id}.${ext}` : undefined,
        })}\n`,
      );
      if (needsCounts && !fs.existsSync(path.join(tmp, 'reports', `${gate.id}.${ext}`))) {
        const reports = path.join(tmp, 'reports');
        fs.mkdirSync(reports, { recursive: true });
        if (isPlaywright) {
          fs.writeFileSync(
            path.join(reports, `${gate.id}.playwright.json`),
            `${JSON.stringify({ suites: [] })}\n`,
          );
        } else {
          fs.writeFileSync(
            path.join(reports, `${gate.id}.jest.json`),
            `${JSON.stringify({
              numTotalTests: total,
              numPassedTests: passed,
              numFailedTests: 0,
              numPendingTests: pending,
              numTodoTests: 0,
              success: gate.id !== 'GATE_TRACEABILITY',
              testResults: [{ name: path.join(REPO_ROOT, 'synthetic.spec.ts'), assertionResults: [] }],
            })}\n`,
          );
        }
      }
    }
    const res = runNode(['--validate-evidence', tmp]);
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/evidence_tests_skipped/);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('INT15 — negative self-test subprocess rejects invalid manifests', () => {
    const res = runNode(['--negative-self-test']);
    expect(res.status).toBe(0);
    expect(res.stdout).toContain('NEGATIVE_SELF_TEST_PASS');
  });

  it('INT15 — rejects stdout-derived (non-JSON) test counts', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p2b5-ev-stdout-'));
    const manifest = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, 'backend/scripts/test/master-dashboard-p2b5-gate-suite-manifest.json'), 'utf8'),
    );
    const head = spawnSync('git', ['-C', REPO_ROOT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
    for (const gate of manifest.mandatoryGates) {
      const needsCounts = ![
        'GATE_EXECUTION_AUTHORITY',
        'GATE_MODULE_REGISTRY',
        'GATE_TYPECHECK',
        'GATE_PRODUCTION_BUILD',
        'GATE_NEST_BOOT',
        'GATE_RELEASE_ISOLATION',
        'GATE_I18N_AUTHORITY',
      ].includes(gate.id);
      const counts = needsCounts
        ? { kind: 'jest', passed: 5, failed: 0, skipped: 0, total: 5 }
        : { kind: 'shell', passed: 0, failed: 0, skipped: 0, total: 0 };
      fs.writeFileSync(
        path.join(tmp, `gate-${gate.id}.json`),
        `${JSON.stringify({
          gateId: gate.id,
          testedCodeSha: head,
          exitStatus: 0,
          counts,
          ...syntheticCiExecutionFields(),
        })}\n`,
      );
    }
    const res = runNode(['--validate-evidence', tmp]);
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/evidence_non_structured_test_counts|evidence_structured_report_path_missing/);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('INT15 — ingest rejects duplicate gate records from merged job artifacts', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p2b5-ev-ingest-dup-'));
    const raw = path.join(tmp, 'raw');
    const flat = path.join(tmp, 'flat');
    fs.mkdirSync(path.join(raw, 'job-a'), { recursive: true });
    fs.mkdirSync(path.join(raw, 'job-b'), { recursive: true });
    const head = spawnSync('git', ['-C', REPO_ROOT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
    const body = JSON.stringify({
      gateId: 'GATE_TRACEABILITY',
      testedCodeSha: head,
      exitStatus: 0,
      ...syntheticCiExecutionFields(),
    });
    fs.writeFileSync(path.join(raw, 'job-a', 'gate-GATE_TRACEABILITY.json'), body);
    fs.writeFileSync(path.join(raw, 'job-b', 'gate-GATE_TRACEABILITY.json'), body);
    const res = runNode(['--ingest-merged-evidence', raw, flat]);
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/evidence_merge_duplicate_gate:GATE_TRACEABILITY/);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('INT15 — rejects duplicate gate evidence records after merge', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p2b5-ev-dup-gate-'));
    const head = spawnSync('git', ['-C', REPO_ROOT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
    fs.writeFileSync(
      path.join(tmp, 'gate-GATE_TRACEABILITY.json'),
      `${JSON.stringify({ gateId: 'GATE_TRACEABILITY', testedCodeSha: head, exitStatus: 0 })}\n`,
    );
    fs.writeFileSync(
      path.join(tmp, 'gate-GATE_TRACEABILITY-2.json'),
      `${JSON.stringify({ gateId: 'GATE_TRACEABILITY', testedCodeSha: head, exitStatus: 0 })}\n`,
    );
    const res = runNode(['--validate-evidence', tmp]);
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/evidence_duplicate_gate_file:GATE_TRACEABILITY|evidence_duplicate_gate:GATE_TRACEABILITY/);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('INT15 — rejects CI run identity mismatch across gate records', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p2b5-ev-ciid-'));
    const manifest = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, 'backend/scripts/test/master-dashboard-p2b5-gate-suite-manifest.json'), 'utf8'),
    );
    const head = spawnSync('git', ['-C', REPO_ROOT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
    writeIntegratedBindingReports(tmp);
    let i = 0;
    for (const gate of manifest.mandatoryGates) {
      const needsCounts = ![
        'GATE_EXECUTION_AUTHORITY',
        'GATE_MODULE_REGISTRY',
        'GATE_TYPECHECK',
        'GATE_PRODUCTION_BUILD',
        'GATE_NEST_BOOT',
        'GATE_RELEASE_ISOLATION',
        'GATE_I18N_AUTHORITY',
      ].includes(gate.id);
      const isVitest = gate.id === 'GATE_FRONTEND_DASHBOARD';
      const isPlaywright = isPlaywrightCertGate(gate.id);
      const ext = isPlaywright ? 'playwright.json' : isVitest ? 'vitest.json' : 'jest.json';
      const kind = isPlaywright ? 'playwright-json' : isVitest ? 'vitest-json' : 'jest-json';
      const pwTotal = playwrightCertGateCaseTotal(manifest, gate.id);
      let total = pwTotal != null ? pwTotal : 10;
      const integratedReport = path.join(tmp, 'reports', `${gate.id}.${ext}`);
      if (fs.existsSync(integratedReport)) {
        const rep = JSON.parse(fs.readFileSync(integratedReport, 'utf8'));
        if (rep.numTotalTests != null) total = rep.numTotalTests;
      }
      const counts = needsCounts
        ? { kind, passed: total, failed: 0, skipped: 0, total, success: true }
        : { kind: 'shell', passed: 0, failed: 0, skipped: 0, total: 0 };
      const reports = path.join(tmp, 'reports');
      fs.mkdirSync(reports, { recursive: true });
      if (needsCounts && !fs.existsSync(path.join(reports, `${gate.id}.${ext}`))) {
        if (isPlaywright) {
          const specs = Array.from({ length: total }, (_, n) => ({
            title: `case-${n}`,
            tests: [{ results: [{ status: 'passed' }] }],
          }));
          fs.writeFileSync(
            path.join(reports, `${gate.id}.playwright.json`),
            `${JSON.stringify({ suites: [{ specs }] })}\n`,
          );
        } else {
          fs.writeFileSync(
            path.join(reports, `${gate.id}.${ext}`),
            `${JSON.stringify({
              numTotalTests: total,
              numPassedTests: total,
              numFailedTests: 0,
              numPendingTests: 0,
              numTodoTests: 0,
              numSkippedTests: 0,
              success: true,
              testResults: [
                {
                  name: path.join(REPO_ROOT, 'synthetic.spec.ts'),
                  assertionResults: [{ title: 'synthetic', status: 'passed' }],
                },
              ],
            })}\n`,
          );
        }
      }
      const ciFields =
        i === 0 ? syntheticCiExecutionFields() : syntheticCiExecutionFields('222:1');
      fs.writeFileSync(
        path.join(tmp, `gate-${gate.id}.json`),
        `${JSON.stringify({
          gateId: gate.id,
          testedCodeSha: head,
          exitStatus: 0,
          counts,
          ...ciFields,
          structuredReportRelative: needsCounts ? `reports/${gate.id}.${ext}` : undefined,
        })}\n`,
      );
      i += 1;
    }
    const res = runNode(['--validate-evidence', tmp]);
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/evidence_ci_run_identity_mismatch/);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('INT15 — rejects evidence when organizations nav gate exitStatus is non-zero (aggregate fail-closed)', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p2b5-orgnav-fail-'));
    const head = spawnSync('git', ['-C', REPO_ROOT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
    fs.writeFileSync(
      path.join(tmp, 'gate-GATE_PLAYWRIGHT_ORGANIZATIONS_NAV.json'),
      `${JSON.stringify({
        gateId: 'GATE_PLAYWRIGHT_ORGANIZATIONS_NAV',
        testedCodeSha: head,
        exitStatus: 1,
        counts: { kind: 'playwright-json', passed: 31, failed: 1, skipped: 0, total: 32, success: false },
        ...syntheticCiExecutionFields(),
        structuredReportRelative: 'reports/GATE_PLAYWRIGHT_ORGANIZATIONS_NAV.playwright.json',
      })}\n`,
    );
    const reports = path.join(tmp, 'reports');
    fs.mkdirSync(reports, { recursive: true });
    const specs = Array.from({ length: 32 }, (_, n) => ({
      title: `case-${n}`,
      tests: [{ results: [{ status: n === 0 ? 'failed' : 'passed' }] }],
    }));
    fs.writeFileSync(
      path.join(reports, 'GATE_PLAYWRIGHT_ORGANIZATIONS_NAV.playwright.json'),
      `${JSON.stringify({ suites: [{ specs }] })}\n`,
    );
    const res = runNode(['--validate-evidence', tmp]);
    expect(res.status).toBeGreaterThan(0);
    expect(res.stderr).toMatch(/evidence_missing_gates:/);
    fs.rmSync(tmp, { recursive: true, force: true });
  });
});