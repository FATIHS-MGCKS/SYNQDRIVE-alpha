/**
 * P2B.5 integrated certification TRACEABILITY (not behavioral certification).
 */
import * as fs from 'fs';
import * as path from 'path';

const REPO_ROOT = path.resolve(__dirname, '../../../../');

interface Binding {
  file: string;
  title: string;
}

interface IntegratedRow {
  id: string;
  meaning: string;
  bindings: Binding[];
}

const CONTRACT = JSON.parse(
  fs.readFileSync(
    path.join(REPO_ROOT, 'architecture/platform-admin/evidence/MASTER_DASHBOARD_P2B5_INTEGRATED_CERTIFICATION_CONTRACT.json'),
    'utf8',
  ),
) as {
  integratedAdversarial: IntegratedRow[];
  executableEntrypoint: string;
  permanentCiWorkflow: string;
};

const GATE_MANIFEST = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'backend/scripts/test/master-dashboard-p2b5-gate-suite-manifest.json'), 'utf8'),
) as {
  schemaVersion?: number;
  failClosed: boolean;
  expectedPlaywrightCases?: number;
  expectedOrganizationsNavPlaywrightCases?: number;
  expectedProspectsSmokePlaywrightCases?: number;
  expectedScreenshotManifest?: number;
  mandatoryGates: Array<{
    id: string;
    continueOnError?: boolean;
    allowSkip?: boolean;
    npmScript?: string;
    shell?: string;
    workingDirectory?: string;
  }>;
};

const BACKEND_PKG = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'backend/package.json'), 'utf8'),
) as { scripts: Record<string, string> };

const FRONTEND_PKG = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'frontend/package.json'), 'utf8'),
) as { scripts: Record<string, string> };

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function bindingResolves(binding: Binding): boolean {
  const full = path.join(REPO_ROOT, binding.file);
  if (!fs.existsSync(full)) return false;
  const source = fs.readFileSync(full, 'utf8');
  const titlePattern = new RegExp(
    `\\b(it|describe)\\(\\s*['\`]${escapeRegExp(binding.title)}`,
  );
  if (titlePattern.test(source)) return true;
  return new RegExp(`\\bit\\.each\\([^)]*['\`]${escapeRegExp(binding.title)}`).test(source);
}

describe('P2B.5 integrated certification traceability (not behavioral certification)', () => {
  it('P2B5 gate manifest schema v2 lists mandatory gates without skip flags', () => {
    expect(GATE_MANIFEST.schemaVersion).toBe(2);
    expect(GATE_MANIFEST.mandatoryGates.length).toBeGreaterThan(0);
    for (const gate of GATE_MANIFEST.mandatoryGates) {
      expect(gate.continueOnError).not.toBe(true);
      expect(gate.allowSkip).not.toBe(true);
      expect(Boolean(gate.npmScript) || Boolean(gate.shell)).toBe(true);
    }
    expect(GATE_MANIFEST.expectedPlaywrightCases).toBe(67);
    expect(GATE_MANIFEST.expectedOrganizationsNavPlaywrightCases).toBe(32);
    expect(GATE_MANIFEST.expectedProspectsSmokePlaywrightCases).toBe(14);
    expect(GATE_MANIFEST.expectedScreenshotManifest).toBe(64);
  });

  it('ORG-NAV-01 — organizations navigation Playwright gate is mandatory and binds four projects', () => {
    const gate = GATE_MANIFEST.mandatoryGates.find((g) => g.id === 'GATE_PLAYWRIGHT_ORGANIZATIONS_NAV');
    expect(gate).toBeTruthy();
    expect(gate?.shell).toContain('master-organizations-navigation.spec.ts');
    for (const project of ['mobile-375', 'tablet-768', 'desktop-1280', 'webkit-iphone-13']) {
      expect(gate?.shell).toContain(project);
    }
  });

  it('ORG-NAV-02 — permanent CI workflow executes organizations nav gate (failure blocks playwright job)', () => {
    const workflow = fs.readFileSync(
      path.join(REPO_ROOT, CONTRACT.permanentCiWorkflow),
      'utf8',
    );
    expect(workflow).toContain('master-dashboard-p2b5-exec-gate.sh GATE_PLAYWRIGHT_ORGANIZATIONS_NAV');
    const p2aIdx = workflow.indexOf('GATE_PLAYWRIGHT_P2A');
    const orgIdx = workflow.indexOf('GATE_PLAYWRIGHT_ORGANIZATIONS_NAV');
    expect(p2aIdx).toBeGreaterThan(-1);
    expect(orgIdx).toBeGreaterThan(p2aIdx);
  });

  it('PRS-SMOKE-01 — prospects smoke Playwright gate is mandatory and binds desktop + mobile projects', () => {
    const gate = GATE_MANIFEST.mandatoryGates.find((g) => g.id === 'GATE_PLAYWRIGHT_PROSPECTS_SMOKE');
    expect(gate).toBeTruthy();
    expect(gate?.shell).toContain('master-prospects-smoke.spec.ts');
    for (const project of ['desktop-1280', 'mobile-375']) {
      expect(gate?.shell).toContain(project);
    }
  });

  it('PRS-SMOKE-02 — permanent CI workflow executes prospects smoke gate after organizations nav', () => {
    const workflow = fs.readFileSync(
      path.join(REPO_ROOT, CONTRACT.permanentCiWorkflow),
      'utf8',
    );
    expect(workflow).toContain('master-dashboard-p2b5-exec-gate.sh GATE_PLAYWRIGHT_PROSPECTS_SMOKE');
    const orgIdx = workflow.indexOf('GATE_PLAYWRIGHT_ORGANIZATIONS_NAV');
    const prsIdx = workflow.indexOf('GATE_PLAYWRIGHT_PROSPECTS_SMOKE');
    expect(orgIdx).toBeGreaterThan(-1);
    expect(prsIdx).toBeGreaterThan(orgIdx);
  });

  it('executable entrypoint and permanent CI workflow paths exist', () => {
    expect(fs.existsSync(path.join(REPO_ROOT, CONTRACT.executableEntrypoint))).toBe(true);
    expect(fs.existsSync(path.join(REPO_ROOT, CONTRACT.permanentCiWorkflow))).toBe(true);
  });

  it('mandatory gate npm scripts are declared in package.json', () => {
    for (const gate of GATE_MANIFEST.mandatoryGates) {
      if (!gate.npmScript) continue;
      const wd = (gate as { workingDirectory?: string }).workingDirectory;
      const scripts = wd === 'frontend' ? FRONTEND_PKG.scripts : BACKEND_PKG.scripts;
      expect(scripts[gate.npmScript!]).toBeTruthy();
    }
  });

  it('integrated adversarial lists INT01–INT15', () => {
    const ids = CONTRACT.integratedAdversarial.map((r) => r.id);
    expect(ids).toEqual([
      'INT01',
      'INT02',
      'INT03',
      'INT04',
      'INT05',
      'INT06',
      'INT07',
      'INT08',
      'INT09',
      'INT10',
      'INT11',
      'INT12',
      'INT13',
      'INT14',
      'INT15',
    ]);
  });

  it('INT15 fail-closed bindings include negative-path spec', () => {
    const row = CONTRACT.integratedAdversarial.find((r) => r.id === 'INT15');
    expect(
      row?.bindings.some((b) => b.file.includes('master-dashboard-p2b5-fail-closed-negative.p2b5.spec.ts')),
    ).toBe(true);
  });

  it.each(CONTRACT.integratedAdversarial.flatMap((row) => row.bindings.map((b) => [row.id, b] as const)))(
    '%s binding resolves to a test title',
    (_id, binding) => {
      expect(bindingResolves(binding)).toBe(true);
    },
  );
});