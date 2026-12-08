import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import {
  installMasterSidebarMocks,
  openMasterSidebarView,
  seedMasterSidebarAuth,
  desktopSidebar,
} from './master-sidebar-v1-fixtures';
import { p2aScenarioFixture, type P2aScenarioId } from './master-dashboard-p2a-r3-fixtures';
import { VIEWPORT_MATRIX, assertScenarioSemantics, assertKeyboardRefresh } from './master-dashboard-p2a-r3-expectations';

const EVIDENCE_DIR =
  process.env.MASTER_DASHBOARD_P2A_EVIDENCE_DIR ??
  path.resolve(__dirname, '../../master-dashboard-p2b5-cert-evidence/p2a-r3');
const BASELINE_PATH = path.join(__dirname, 'master-dashboard-p2a-axe-p0-baseline.json');
const SCENARIOS: P2aScenarioId[] = [
  'E01',
  'E02',
  'E03',
  'E04',
  'E05',
  'E06',
  'E07',
  'E08',
  'E09',
  'E10',
  'E11',
  'E12',
  'E13',
  'E14',
  'E15',
  'E16',
];

type ManifestRow = {
  scenario: P2aScenarioId;
  viewport: string;
  theme: 'light' | 'dark';
  verdict: 'PASS' | 'FAIL';
  screenshotPath: string;
};

const screenshotManifest: ManifestRow[] = [];

test.beforeEach(({ }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-1440', 'P2A certification uses in-test viewport sizing');
});

test.describe.configure({ mode: 'serial' });

async function routeOperational(page: Page, scenario: P2aScenarioId) {
  await page.route('**/admin/dashboard/operational', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(p2aScenarioFixture(scenario)),
    });
  });
}

async function preparePage(page: Page, scenario: P2aScenarioId, locale: 'en' | 'de', theme: 'light' | 'dark') {
  await page.addInitScript(
    ({ loc, th }) => {
      localStorage.setItem('synqdrive.locale', loc);
      localStorage.setItem('synqdrive-theme-preference', th);
    },
    { loc: locale, th: theme },
  );
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
  await seedMasterSidebarAuth(page, locale);
  await installMasterSidebarMocks(page);
  await routeOperational(page, scenario);
}

for (const scenario of SCENARIOS) {
  if (scenario === 'E16') continue;
  for (const vp of VIEWPORT_MATRIX) {
    test(`P2A ${scenario} ${vp.slug} semantic certification`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await preparePage(page, scenario, vp.width >= 1024 ? 'en' : 'en', vp.theme);
      await openMasterSidebarView(page, 'dashboard', { width: vp.width, height: vp.height, theme: vp.theme });
      await assertScenarioSemantics(page, scenario, 'en');
      if (scenario === 'E11' && vp.slug.startsWith('desktop')) {
        await expect(desktopSidebar(page)).toBeVisible();
      }
      const fileName = `${scenario}-${vp.slug}.png`;
      const screenshotPath = path.join(EVIDENCE_DIR, fileName);
      await fs.mkdir(EVIDENCE_DIR, { recursive: true });
      await page.screenshot({ path: screenshotPath, fullPage: true, animations: 'disabled' });
      screenshotManifest.push({
        scenario,
        viewport: vp.slug,
        theme: vp.theme,
        verdict: 'PASS',
        screenshotFile: fileName,
        screenshotPath: fileName,
      });
    });
  }
}

test('P2A E13 drilldown navigates to platform ops processing', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await preparePage(page, 'E13', 'en', 'light');
  await openMasterSidebarView(page, 'dashboard', { width: 1440, height: 900, theme: 'light' });
  const investigate = page.getByRole('button', { name: /Investigate/i }).first();
  await expect(investigate).toBeVisible();
  await investigate.click();
  await expect(page).toHaveURL(/view=platform-ops/, { timeout: 15_000 });
});

for (const vp of VIEWPORT_MATRIX) {
  test(`P2A E16 ${vp.slug} failed refresh retains evidence`, async ({ page }) => {
    const good = p2aScenarioFixture('E03');
    let calls = 0;
    await page.addInitScript(({ th }) => {
      localStorage.setItem('synqdrive.locale', 'en');
      localStorage.setItem('synqdrive-theme-preference', th);
    }, { th: vp.theme });
    await page.emulateMedia({ colorScheme: vp.theme, reducedMotion: 'reduce' });
    await seedMasterSidebarAuth(page, 'en');
    await installMasterSidebarMocks(page);
    await page.unroute('**/admin/dashboard/operational');
    await page.route('**/admin/dashboard/operational', async (route) => {
      calls += 1;
      if (calls === 1) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(good),
        });
      }
      return route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'refresh failed' }),
      });
    });
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await openMasterSidebarView(page, 'dashboard', { width: vp.width, height: vp.height, theme: vp.theme });
    await expect(page.getByText(/Critical|active issues/i).first()).toBeVisible();
    const refreshBtn = page.getByRole('button', { name: /Refresh dashboard/i }).first();
    const refreshCall = page.waitForResponse((r) => r.url().includes('/admin/dashboard/operational'), {
      timeout: 15_000,
    });
    await refreshBtn.click();
    await refreshCall;
    await expect.poll(() => calls).toBeGreaterThanOrEqual(2);
    const statusRegion = page.getByRole('region', { name: /Platform status/i });
    await expect(statusRegion.getByText(/Data may be outdated/i)).toBeVisible({ timeout: 15_000 });
    await expect(statusRegion.getByText(/Unknown/i).first()).toBeVisible();
    await expect(page.getByText(/BullMQ failed jobs|active issues/i).first()).toBeVisible();
    const fileName = `E16-${vp.slug}.png`;
    const screenshotPath = path.join(EVIDENCE_DIR, fileName);
    await fs.mkdir(EVIDENCE_DIR, { recursive: true });
    await page.screenshot({ path: screenshotPath, fullPage: true, animations: 'disabled' });
    screenshotManifest.push({
      scenario: 'E16',
      viewport: vp.slug,
      theme: vp.theme,
      verdict: 'PASS',
      screenshotFile: fileName,
      screenshotPath: fileName,
    });
  });
}

function seriousCriticalFingerprints(
  violations: Array<{ id: string; impact?: string | null; nodes: Array<{ target: string[] }> }>,
): string[] {
  return violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .flatMap((v) => v.nodes.map((n) => `${v.id}:${n.target[0] ?? ''}`));
}

test('P2A axe E03 baseline comparison (no new serious/critical)', async ({ page }) => {
  await preparePage(page, 'E03', 'en', 'light');
  await openMasterSidebarView(page, 'dashboard', { width: 1440, height: 900, theme: 'light' });
  const results = await new AxeBuilder({ page }).withTags(['wcag2aa']).analyze();
  const baseline = JSON.parse(await fs.readFile(BASELINE_PATH, 'utf8')) as {
    fingerprints: string[];
    violationIds?: string[];
    seriousCount?: number;
    criticalCount?: number;
  };
  const baselineFpSet = new Set(baseline.fingerprints);
  const baselineIdSet = new Set(baseline.violationIds ?? ['color-contrast']);
  const currentFingerprints = seriousCriticalFingerprints(results.violations);
  const newFingerprints = currentFingerprints.filter((fp) => !baselineFpSet.has(fp));
  const newRuleIds = [
    ...new Set(
      results.violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => v.id)
        .filter((id) => !baselineIdSet.has(id)),
    ),
  ];
  const currentSerious = results.violations.filter((v) => v.impact === 'serious');
  const currentCritical = results.violations.filter((v) => v.impact === 'critical');
  await fs.writeFile(
    path.join(EVIDENCE_DIR, 'axe-e03-comparison.json'),
    JSON.stringify(
      {
        baseline: {
          violationIds: [...baselineIdSet],
          fingerprints: baseline.fingerprints,
          seriousCount: baseline.seriousCount ?? null,
          criticalCount: baseline.criticalCount ?? null,
        },
        current: {
          violationIds: [...new Set(results.violations.map((v) => v.id))],
          fingerprints: currentFingerprints,
          seriousCount: currentSerious.length,
          criticalCount: currentCritical.length,
        },
        newFingerprints,
        newRuleIds,
      },
      null,
      2,
    ),
  );
  expect(newRuleIds).toHaveLength(0);
  expect(newFingerprints).toHaveLength(0);
  expect(currentSerious.length + currentCritical.length).toBe(0);
  await assertKeyboardRefresh(page);
});

test('P2C.4 axe E03 dark theme (zero serious/critical)', async ({ page }) => {
  await preparePage(page, 'E03', 'en', 'dark');
  await openMasterSidebarView(page, 'dashboard', { width: 1440, height: 900, theme: 'dark' });
  const results = await new AxeBuilder({ page }).withTags(['wcag2aa']).analyze();
  const seriousCritical = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical',
  );
  await fs.writeFile(
    path.join(EVIDENCE_DIR, 'axe-e03-dark-p2c4.json'),
    JSON.stringify(
      {
        theme: 'dark',
        violationIds: seriousCritical.map((v) => v.id),
        fingerprints: seriousCriticalFingerprints(results.violations),
      },
      null,
      2,
    ),
  );
  expect(seriousCritical).toHaveLength(0);
});

test.afterAll(async () => {
  await fs.mkdir(EVIDENCE_DIR, { recursive: true });
  await fs.writeFile(
    path.join(EVIDENCE_DIR, 'screenshot-manifest.json'),
    JSON.stringify({ capturedAt: new Date().toISOString(), rows: screenshotManifest }, null, 2),
  );
});

test('P2A screenshot matrix manifest (64/64)', () => {
  expect(screenshotManifest.length).toBe(64);
});