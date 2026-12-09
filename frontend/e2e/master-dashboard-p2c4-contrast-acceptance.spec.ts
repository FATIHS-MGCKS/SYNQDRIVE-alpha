import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { clickVehicleDetailTab } from './vehicle-detail-baseline-fixtures';
import { openVehicleDetailRental, openVehicleFromFleet } from './vehicle-detail-fixtures';
import type { P2aScenarioId } from './master-dashboard-p2a-r3-fixtures';
import {
  assertMatrixCellContext,
  createIsolatedE16Page,
  createIsolatedMasterDashboardPage,
  HISTORICAL_COLOR_CONTRAST_FINGERPRINTS,
  measureChipAndTextContrast,
  measureFocusContrast,
  measureHeroEmphasisContrast,
  measureRenderedSqChips,
  maybeExpandPlatformGroup,
  openDashboardWithLoadingObservation,
  playwrightWorkerBrowser,
  runE16FailedRefreshFlow,
  seriousCriticalFingerprints,
  type ContrastMatrixRow,
  type ContrastSample,
  type SharedConsumerRow,
  wcagTextContrastRequirement,
} from './master-dashboard-p2c4-contrast-helpers';
import { openMasterSidebarView, seedMasterSidebarAuth, installMasterSidebarMocks } from './master-sidebar-v1-fixtures';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EVIDENCE_DIR =
  process.env.MASTER_DASHBOARD_P2C4_EVIDENCE_DIR ??
  path.resolve(__dirname, '../../master-dashboard-p2b5-cert-evidence/p2c4-contrast');

const MATRIX_SCENARIOS: P2aScenarioId[] = [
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
];

const VIEWPORTS = [
  { width: 1440, height: 900, slug: 'desktop-1440x900' },
  { width: 390, height: 844, slug: 'mobile-390x844' },
] as const;

test.beforeEach(({ }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-1440', 'P2C.4 contrast harness uses in-test viewport');
});

test.describe.configure({ mode: 'serial' });

test('P2C.4 strict contrast — axe matrix E01–E16', async ({ page }) => {
  test.setTimeout(1_200_000);
  const browser = playwrightWorkerBrowser(page);
  const matrix: ContrastMatrixRow[] = [];

  for (const scenario of MATRIX_SCENARIOS) {
    for (const vp of VIEWPORTS) {
      for (const theme of ['light', 'dark'] as const) {
        const { context, page } = await createIsolatedMasterDashboardPage(browser, scenario, theme, vp, {
          exerciseLoading: true,
        });
        try {
          const loadingObserved = await openDashboardWithLoadingObservation(page, theme, vp, true);
          await assertMatrixCellContext(page, scenario, theme, vp);
          await maybeExpandPlatformGroup(page, scenario);
          const results = await new AxeBuilder({ page }).withTags(['wcag2aa']).analyze();
          const fingerprints = seriousCriticalFingerprints(results.violations);
          const serious = results.violations.filter((v) => v.impact === 'serious');
          const critical = results.violations.filter((v) => v.impact === 'critical');
          const pass = serious.length + critical.length === 0;
          matrix.push({
            scenario,
            viewport: `${vp.slug}-${theme}`,
            theme,
            axeSerious: serious.length,
            axeCritical: critical.length,
            axeFingerprints: fingerprints,
            pass,
            isolation: {
              themeVerified: true,
              viewportVerified: true,
              scenarioVerified: true,
              loadingObserved,
            },
          });
          expect(serious.length + critical.length, `${scenario} ${vp.slug} ${theme}`).toBe(0);
        } finally {
          await context.close();
        }
      }
    }
  }

  for (const vp of VIEWPORTS) {
    for (const theme of ['light', 'dark'] as const) {
      const { context, page } = await createIsolatedE16Page(browser, theme, vp);
      try {
        await runE16FailedRefreshFlow(page, vp, theme);
        const themeState = await page.evaluate(() => ({
          darkClass: document.documentElement.classList.contains('dark'),
          preference: localStorage.getItem('synqdrive-theme-preference'),
        }));
        expect(themeState.preference).toBe(theme);
        expect(themeState.darkClass).toBe(theme === 'dark');
        const size = page.viewportSize();
        expect(size?.width).toBe(vp.width);
        expect(size?.height).toBe(vp.height);
        const results = await new AxeBuilder({ page }).withTags(['wcag2aa']).analyze();
        const serious = results.violations.filter((v) => v.impact === 'serious');
        const critical = results.violations.filter((v) => v.impact === 'critical');
        const pass = serious.length + critical.length === 0;
        matrix.push({
          scenario: 'E16',
          viewport: `${vp.slug}-${theme}`,
          theme,
          axeSerious: serious.length,
          axeCritical: critical.length,
          axeFingerprints: seriousCriticalFingerprints(results.violations),
          pass,
          isolation: {
            themeVerified: true,
            viewportVerified: true,
            scenarioVerified: true,
            loadingObserved: false,
            e16RefreshVerified: true,
          },
        });
        expect(serious.length + critical.length, `E16 ${vp.slug} ${theme}`).toBe(0);
      } finally {
        await context.close();
      }
    }
  }

  await fs.mkdir(EVIDENCE_DIR, { recursive: true });
  await fs.writeFile(
    path.join(EVIDENCE_DIR, 'browser-axe-matrix.json'),
    JSON.stringify({ capturedAt: new Date().toISOString(), rows: matrix }, null, 2),
  );
  expect(matrix).toHaveLength(64);
  expect(matrix.every((r) => r.pass)).toBe(true);
  expect(matrix.every((r) => r.isolation.themeVerified && r.isolation.viewportVerified)).toBe(true);
});

test('P2C.4 — historical fingerprint reconciliation (E03 desktop light)', async ({ page: workerPage }) => {
  const browser = playwrightWorkerBrowser(workerPage);
  const { context, page } = await createIsolatedMasterDashboardPage(browser, 'E03', 'light', {
    width: 1440,
    height: 900,
  });
  try {
    await openDashboardWithLoadingObservation(page, 'light', { width: 1440, height: 900 }, false);
    await maybeExpandPlatformGroup(page, 'E03');
    const results = await new AxeBuilder({ page }).withTags(['wcag2aa']).analyze();
    const current = new Set(seriousCriticalFingerprints(results.violations));
    const reconciliation = HISTORICAL_COLOR_CONTRAST_FINGERPRINTS.map((fp) => ({
      fingerprint: fp,
      stillPresent: current.has(fp),
      verdict: current.has(fp) ? 'UNRESOLVED' : 'RESOLVED',
    }));
    await fs.mkdir(EVIDENCE_DIR, { recursive: true });
    await fs.writeFile(
      path.join(EVIDENCE_DIR, 'historical-fingerprint-reconciliation.json'),
      JSON.stringify({ capturedAt: new Date().toISOString(), reconciliation }, null, 2),
    );
    expect(reconciliation.filter((r) => r.stillPresent)).toHaveLength(0);
  } finally {
    await context.close();
  }
});

test('P2C.4 — computed contrast (composited) chips, muted, focus — light + dark', async ({ page }) => {
  test.setTimeout(120_000);
  const browser = playwrightWorkerBrowser(page);
  const allSamples: Record<string, ContrastSample[]> = {};
  for (const theme of ['light', 'dark'] as const) {
    const { context, page } = await createIsolatedMasterDashboardPage(browser, 'E03', theme, {
      width: 1440,
      height: 900,
    });
    try {
      await openDashboardWithLoadingObservation(page, theme, { width: 1440, height: 900 }, false);
      await maybeExpandPlatformGroup(page, 'E03');
      const chipSamples = await measureChipAndTextContrast(page);
      const focus = await measureFocusContrast(page);
      const hero = await measureHeroEmphasisContrast(page);
      const merged = [...chipSamples, focus, hero];
      allSamples[theme] = merged;
      for (const s of merged) {
        const req =
          s.fontWeight != null && s.fontSizePx > 0
            ? wcagTextContrastRequirement(s.fontSizePx, s.fontWeight)
            : s.required;
        expect(s.required, `${theme}:${s.label} required threshold`).toBe(req);
        expect(s.pass, `${theme}:${s.label} ratio=${s.ratio.toFixed(2)} req=${s.required}`).toBe(true);
      }
    } finally {
      await context.close();
    }
  }
  await fs.mkdir(EVIDENCE_DIR, { recursive: true });
  await fs.writeFile(
    path.join(EVIDENCE_DIR, 'computed-contrast-ratios.json'),
    JSON.stringify({ capturedAt: new Date().toISOString(), samplesByTheme: allSamples }, null, 2),
  );
});

test('P2C.4 — shared token consumers (rendered browser)', async ({ page }) => {
  test.setTimeout(240_000);
  const browser = playwrightWorkerBrowser(page);
  const rows: SharedConsumerRow[] = [];
  for (const theme of ['light', 'dark'] as const) {
    const { context: masterCtx, page: masterPage } = await createIsolatedMasterDashboardPage(
      browser,
      'E03',
      theme,
      { width: 1440, height: 900 },
    );
    let masterSamples: ContrastSample[] = [];
    try {
      await openDashboardWithLoadingObservation(masterPage, theme, { width: 1440, height: 900 }, false);
      masterSamples = await measureRenderedSqChips(masterPage, '#master-main', 'master-dashboard');
      expect(masterSamples.length, 'master dashboard rendered chips').toBeGreaterThan(0);
    } finally {
      await masterCtx.close();
    }

    const opsCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      colorScheme: theme,
    });
    const opsPage = await opsCtx.newPage();
    let opsSamples: ContrastSample[] = [];
    try {
      await opsPage.addInitScript((th) => {
        localStorage.setItem('synqdrive.locale', 'en');
        localStorage.setItem('synqdrive-theme-preference', th);
      }, theme);
      await opsPage.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await seedMasterSidebarAuth(opsPage, 'en');
      await installMasterSidebarMocks(opsPage);
      await openMasterSidebarView(opsPage, 'platform-ops', { width: 1440, height: 900, theme });
      opsSamples = await measureRenderedSqChips(opsPage, '#master-main', 'master-platform-ops');
      expect(opsSamples.length, 'platform-ops rendered chips').toBeGreaterThan(0);
    } finally {
      await opsCtx.close();
    }

    const rentalCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      colorScheme: theme,
    });
    const rentalPage = await rentalCtx.newPage();
    let rentalSamples: ContrastSample[] = [];
    try {
      await rentalPage.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await openVehicleDetailRental(rentalPage, { theme, locale: 'en' });
      await openVehicleFromFleet(rentalPage, 'VD-LIVE');
      await clickVehicleDetailTab(rentalPage, 'Requirements');
      await expect(rentalPage.locator('[data-testid="vehicle-requirements-view"]')).toBeVisible({
        timeout: 20_000,
      });
      rentalSamples = await measureRenderedSqChips(
        rentalPage,
        '[data-testid="vehicle-requirements-view"]',
        'rental-requirements',
      );
      expect(rentalSamples.length, 'rental requirements rendered status chips').toBeGreaterThan(0);
    } finally {
      await rentalCtx.close();
    }

    for (const [product, samples] of [
      ['master-dashboard', masterSamples],
      ['master-platform-ops', opsSamples],
      ['rental-requirements', rentalSamples],
    ] as const) {
      const pass = samples.every((s) => s.pass);
      rows.push({
        product,
        theme,
        chipsMeasured: samples.length,
        samples,
        pass,
      });
      expect(pass, `${product} ${theme}`).toBe(true);
    }
  }
  await fs.mkdir(EVIDENCE_DIR, { recursive: true });
  await fs.writeFile(
    path.join(EVIDENCE_DIR, 'shared-consumer-browser-contrast.json'),
    JSON.stringify({ capturedAt: new Date().toISOString(), rows }, null, 2),
  );
  expect(rows).toHaveLength(6);
  expect(rows.every((r) => r.pass)).toBe(true);
});