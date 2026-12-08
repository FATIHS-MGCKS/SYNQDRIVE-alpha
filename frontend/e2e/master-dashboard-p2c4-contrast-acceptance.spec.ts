import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import {
  installMasterSidebarMocks,
  openMasterSidebarView,
  seedMasterSidebarAuth,
} from './master-sidebar-v1-fixtures';
import { p2aScenarioFixture, type P2aScenarioId } from './master-dashboard-p2a-r3-fixtures';
import {
  HISTORICAL_COLOR_CONTRAST_FINGERPRINTS,
  measureChipAndTextContrast,
  measureFocusContrast,
  seriousCriticalFingerprints,
  type ContrastMatrixRow,
  type ContrastSample,
} from './master-dashboard-p2c4-contrast-helpers';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EVIDENCE_DIR =
  process.env.MASTER_DASHBOARD_P2C4_EVIDENCE_DIR ??
  path.resolve(__dirname, '../../master-dashboard-p2b5-cert-evidence/p2c4-contrast');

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

const VIEWPORTS = [
  { width: 1440, height: 900, slug: 'desktop-1440x900' },
  { width: 390, height: 844, slug: 'mobile-390x844' },
] as const;

test.beforeEach(({ }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-1440', 'P2C.4 contrast harness uses in-test viewport');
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

async function preparePage(page: Page, scenario: P2aScenarioId, theme: 'light' | 'dark') {
  await page.addInitScript(
    ({ th }) => {
      localStorage.setItem('synqdrive.locale', 'en');
      localStorage.setItem('synqdrive-theme-preference', th);
    },
    { th: theme },
  );
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
  await seedMasterSidebarAuth(page, 'en');
  await installMasterSidebarMocks(page);
  await routeOperational(page, scenario);
}

async function maybeExpandPlatformGroup(page: Page, scenario: P2aScenarioId) {
  if (scenario !== 'E11' && scenario !== 'E03') return;
  const coreBtn = page.locator('button[aria-expanded]').filter({ hasText: /Core/i }).first();
  if (await coreBtn.isVisible().catch(() => false)) {
    await coreBtn.click();
    await expect(coreBtn).toHaveAttribute('aria-expanded', 'true');
  }
}

test('P2C.4 strict contrast — axe matrix E01–E16', async ({ page }) => {
  test.setTimeout(900_000);
  const matrix: ContrastMatrixRow[] = [];

  for (const scenario of SCENARIOS) {
    for (const vp of VIEWPORTS) {
      for (const theme of ['light', 'dark'] as const) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await preparePage(page, scenario, theme);
        await openMasterSidebarView(page, 'dashboard', { width: vp.width, height: vp.height, theme });
        await maybeExpandPlatformGroup(page, scenario);
        const results = await new AxeBuilder({ page }).withTags(['wcag2aa']).analyze();
        const fingerprints = seriousCriticalFingerprints(results.violations);
        const serious = results.violations.filter((v) => v.impact === 'serious');
        const critical = results.violations.filter((v) => v.impact === 'critical');
        matrix.push({
          scenario,
          viewport: `${vp.slug}-${theme}`,
          theme,
          axeSerious: serious.length,
          axeCritical: critical.length,
          axeFingerprints: fingerprints,
          pass: serious.length + critical.length === 0,
        });
        expect.soft(serious.length + critical.length, `${scenario} ${vp.slug} ${theme}`).toBe(0);
      }
    }
  }

  await fs.mkdir(EVIDENCE_DIR, { recursive: true });
  await fs.writeFile(
    path.join(EVIDENCE_DIR, 'browser-axe-matrix.json'),
    JSON.stringify({ capturedAt: new Date().toISOString(), rows: matrix }, null, 2),
  );
  const failed = matrix.filter((r) => !r.pass);
  expect(failed, `axe failures: ${failed.map((f) => `${f.scenario}/${f.viewport}`).join(', ')}`).toHaveLength(0);
});

test('P2C.4 — historical fingerprint reconciliation (E03 desktop light)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await preparePage(page, 'E03', 'light');
  await openMasterSidebarView(page, 'dashboard', { width: 1440, height: 900, theme: 'light' });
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
  const unresolved = reconciliation.filter((r) => r.stillPresent);
  expect(unresolved).toHaveLength(0);
});

test('P2C.4 — computed contrast (composited) chips, muted, focus — light + dark', async ({ page }) => {
  const allSamples: Record<string, ContrastSample[]> = {};
  for (const theme of ['light', 'dark'] as const) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await preparePage(page, 'E03', theme);
    await openMasterSidebarView(page, 'dashboard', { width: 1440, height: 900, theme });
    await maybeExpandPlatformGroup(page, 'E03');
    const chipSamples = await measureChipAndTextContrast(page, theme);
    const focus = await measureFocusContrast(page);
    const largeHeroRatio = await page.evaluate(() => {
      function parseRgb(css: string): [number, number, number, number] | null {
        const m = css.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
        if (!m) return null;
        return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] != null ? Number(m[4]) : 1];
      }
      function relLum(rgb: [number, number, number]): number {
        const ch = rgb.map((v) => {
          const c = v / 255;
          return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
      }
      function effectiveBackground(el: Element): string {
        let node: Element | null = el;
        while (node && node !== document.documentElement) {
          const bg = getComputedStyle(node).backgroundColor;
          const parsed = parseRgb(bg);
          if (parsed && parsed[3] > 0.01) return bg;
          node = node.parentElement;
        }
        return 'rgb(255, 255, 255)';
      }
      function contrastRatio(fgCss: string, bgCss: string): number {
        const fg = parseRgb(fgCss);
        const bg = parseRgb(bgCss);
        if (!fg || !bg) return 0;
        const l1 = relLum([fg[0], fg[1], fg[2]]);
        const l2 = relLum([bg[0], bg[1], bg[2]]);
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      }
      const el =
        document.querySelector('section[aria-labelledby="dashboard-status-hero"] p.text-sm.font-semibold') ??
        document.querySelector('section[aria-labelledby="dashboard-status-hero"] .sq-chip');
      if (!el) return null;
      const cs = getComputedStyle(el);
      const ratio = contrastRatio(cs.color, effectiveBackground(el));
      const px = Number.parseFloat(cs.fontSize) || 14;
      const fontWeight = Number.parseInt(cs.fontWeight, 10) || 400;
      const isLarge = px >= 18 || (px >= 14 && fontWeight >= 600);
      const required = isLarge ? 3 : 4.5;
      return { ratio, fontSizePx: px, required, pass: ratio >= required };
    });
    const merged = [...chipSamples];
    if (focus) merged.push(focus);
    if (largeHeroRatio) {
      merged.push({
        label: 'hero-status-heading',
        ratio: largeHeroRatio.ratio,
        foreground: 'computed',
        background: 'computed',
        fontSizePx: largeHeroRatio.fontSizePx,
        required: largeHeroRatio.required,
        pass: largeHeroRatio.pass,
      });
    }
    allSamples[theme] = merged;
    for (const s of merged) {
      expect(s.pass, `${theme}:${s.label} ratio=${s.ratio.toFixed(2)} req=${s.required}`).toBe(true);
    }
  }
  await fs.mkdir(EVIDENCE_DIR, { recursive: true });
  await fs.writeFile(
    path.join(EVIDENCE_DIR, 'computed-contrast-ratios.json'),
    JSON.stringify({ capturedAt: new Date().toISOString(), samplesByTheme: allSamples }, null, 2),
  );
});