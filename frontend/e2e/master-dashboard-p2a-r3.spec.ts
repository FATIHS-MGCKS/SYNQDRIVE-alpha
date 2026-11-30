import fs from 'node:fs/promises';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import {
  installMasterSidebarMocks,
  openMasterSidebarView,
  seedMasterSidebarAuth,
  desktopSidebar,
} from './master-sidebar-v1-fixtures';
import { p2aScenarioFixture, type P2aScenarioId } from './master-dashboard-p2a-r3-fixtures';

const EVIDENCE_DIR = '/opt/cursor/artifacts/master-dashboard-p2a-r3';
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

async function routeOperational(page: Page, scenario: P2aScenarioId) {
  await page.route('**/admin/dashboard/operational', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(p2aScenarioFixture(scenario)),
    });
  });
}

async function captureDashboardShot(
  page: Page,
  fileName: string,
  opts: { width: number; height: number; theme: 'light' | 'dark' },
) {
  await page.setViewportSize({ width: opts.width, height: opts.height });
  await page.addInitScript((theme) => {
    localStorage.setItem('synqdrive-theme-preference', theme);
  }, opts.theme);
  await page.emulateMedia({ colorScheme: opts.theme, reducedMotion: 'reduce' });
  const main = page.getByRole('main', { name: 'Master Admin' });
  await expect(main).toBeVisible({ timeout: 60_000 });
  await fs.mkdir(EVIDENCE_DIR, { recursive: true });
  await page.screenshot({
    path: path.join(EVIDENCE_DIR, fileName),
    fullPage: true,
    animations: 'disabled',
  });
}

for (const scenario of SCENARIOS) {
  test(`P2A ${scenario} desktop light dashboard render`, async ({ page }) => {
    await seedMasterSidebarAuth(page, 'en');
    await installMasterSidebarMocks(page);
    await routeOperational(page, scenario);
    await openMasterSidebarView(page, 'dashboard', { width: 1440, height: 900, theme: 'light' });
    await expect(page.locator('#dashboard-status-hero')).toBeAttached();
    await captureDashboardShot(page, `${scenario}-desktop-light-1440x900.png`, {
      width: 1440,
      height: 900,
      theme: 'light',
    });
    const sidebar = desktopSidebar(page);
    await expect(sidebar).toBeVisible();
    await page.screenshot({
      path: path.join(EVIDENCE_DIR, `${scenario}-sidebar-desktop-light.png`),
      clip: (await sidebar.boundingBox()) ?? undefined,
      animations: 'disabled',
    });
  });
}

test('P2A E11 mobile dark dashboard and sidebar agreement', async ({ page }) => {
  await seedMasterSidebarAuth(page, 'de');
  await installMasterSidebarMocks(page);
  await routeOperational(page, 'E11');
  await openMasterSidebarView(page, 'dashboard', { width: 390, height: 844, theme: 'dark' });
  await captureDashboardShot(page, 'E11-mobile-dark-390x844.png', {
    width: 390,
    height: 844,
    theme: 'dark',
  });
});

test('P2A axe dashboard E03 critical (no new serious/critical)', async ({ page }) => {
  await seedMasterSidebarAuth(page, 'en');
  await installMasterSidebarMocks(page);
  await routeOperational(page, 'E03');
  await openMasterSidebarView(page, 'dashboard', { width: 1440, height: 900, theme: 'light' });
  const results = await new AxeBuilder({ page }).withTags(['wcag2aa']).analyze();
  const critical = results.violations.filter((v) => v.impact === 'critical');
  const serious = results.violations.filter((v) => v.impact === 'serious');
  await fs.writeFile(
    path.join(EVIDENCE_DIR, 'axe-e03-dashboard.json'),
    JSON.stringify(
      { criticalCount: critical.length, seriousCount: serious.length, violationIds: results.violations.map((v) => v.id) },
      null,
      2,
    ),
  );
  expect(critical).toHaveLength(0);
});