import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { expect, test } from '@playwright/test';
import { playwrightWorkerBrowser } from './master-dashboard-p2c4-contrast-helpers';
import type { SupportedLocale } from '../src/i18n/locales';
import { OFFICIAL_PRODUCT_LOCALE_CODES } from '../src/i18n/locales';
import { productionOperationalDashboardFixture } from '../src/master/dashboard/master-dashboard-fixtures';
import {
  openP2c5Dashboard,
  P2C5_REFRESH_IN_PROGRESS,
  P2C5_REFRESH_LABEL,
  readRefreshButtonBox,
} from './master-dashboard-p2c5-refresh-helpers';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EVIDENCE_DIR = process.env.MASTER_DASHBOARD_P2C5_EVIDENCE_DIR;

test.beforeEach(({ }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-1440', 'P2C.5 refresh harness uses desktop-1440');
});

test.describe.configure({ mode: 'serial' });

test('P2C.5 REF04/REF06/REF16/REF18 — manual refresh retains content, focus, aria-busy', async ({
  page,
}) => {
  const marker = productionOperationalDashboardFixture({
    overallStatus: 'warning',
    incidentSummary: { count: 3, highestSeverity: 'critical', affectedOrganizationCount: 1 },
  });
  await openP2c5Dashboard(page, 'en', 'light', { delayMs: 600, body: marker });
  await expect(page.getByText('3 active issues')).toBeVisible();
  const btn = page.locator('[data-testid="dashboard-manual-refresh-button"]');
  await btn.focus();
  const beforeBox = await readRefreshButtonBox(page);
  await btn.click();
  await expect(btn).toHaveAttribute('aria-busy', 'true');
  await expect(btn).toHaveAttribute('aria-disabled', 'true');
  await expect(page.getByText('3 active issues')).toBeVisible();
  await expect(btn).toContainText(P2C5_REFRESH_IN_PROGRESS.en);
  const focused = await page.evaluate(() => document.activeElement?.getAttribute('data-testid'));
  expect(focused).toBe('dashboard-manual-refresh-button');
  const duringBox = await readRefreshButtonBox(page);
  expect(beforeBox).not.toBeNull();
  expect(duringBox).not.toBeNull();
  if (beforeBox && duringBox) {
    expect(Math.abs(beforeBox.width - duringBox.width)).toBeLessThan(2);
    expect(Math.abs(beforeBox.x - duringBox.x)).toBeLessThan(2);
  }
  const liveRegions = await page.locator('[aria-live]').allTextContents();
  expect(liveRegions.join(' ')).not.toContain(P2C5_REFRESH_IN_PROGRESS.en);
  await expect(btn).toHaveAttribute('aria-busy', 'false', { timeout: 15_000 });
});

test('P2C.5 REF05/REF18 — scheduled background refresh is non-live', async ({ page }) => {
  test.setTimeout(120_000);
  const requestCounter = { hits: 0 };
  await page.clock.install();
  await openP2c5Dashboard(page, 'en', 'light', {
    delayMs: 0,
    backgroundDelayMs: 20_000,
    requestCounter,
  });
  // runFor (not fastForward) must fire setInterval; second tick fetches after P3 coalesce on first tick.
  await page.clock.runFor(62_000);
  await page.clock.runFor(62_000);
  await expect.poll(() => requestCounter.hits).toBeGreaterThan(1);
  await expect(page.locator('[data-testid="dashboard-background-refresh-indicator"]')).toBeVisible({
    timeout: 25_000,
  });
  await expect(page.locator('[data-testid="dashboard-background-refresh-indicator"]')).toHaveAttribute(
    'aria-hidden',
    'true',
  );
});

test('P2C.5 REF08/REF09 — failed refresh retains last known content', async ({ page }) => {
  await openP2c5Dashboard(page, 'en', 'light', { delayMs: 500, refreshFailsWith500: true });
  await expect(page.getByText('4 active issues')).toBeVisible();
  const btn = page.locator('[data-testid="dashboard-manual-refresh-button"]');
  await btn.click();
  await expect(btn).toHaveAttribute('aria-busy', 'true', { timeout: 5_000 });
  await expect(btn).toHaveAttribute('aria-busy', 'false', { timeout: 15_000 });
  await expect(page.getByText('4 active issues')).toBeVisible();
});

test('P2C.5 REF17/REF19 — rendered refresh copy in all nine locales (light)', async ({ page }) => {
  test.setTimeout(600_000);
  const browser = playwrightWorkerBrowser(page);
  const localeResults: Array<{ locale: SupportedLocale; pass: boolean }> = [];
  for (const locale of OFFICIAL_PRODUCT_LOCALE_CODES) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const localePage = await context.newPage();
    try {
      await openP2c5Dashboard(localePage, locale, 'light', { delayMs: 400 });
      const btn = localePage.locator('[data-testid="dashboard-manual-refresh-button"]');
      await expect(btn).toContainText(P2C5_REFRESH_LABEL[locale]);
      await btn.click();
      await expect(btn).toContainText(P2C5_REFRESH_IN_PROGRESS[locale], { timeout: 5_000 });
      await expect(btn).toHaveAttribute('aria-busy', 'false', { timeout: 20_000 });
      localeResults.push({ locale, pass: true });
    } finally {
      await context.close();
    }
  }
  if (EVIDENCE_DIR) {
    await fs.mkdir(EVIDENCE_DIR, { recursive: true });
    await fs.writeFile(
      path.join(EVIDENCE_DIR, 'nine-locale-browser-refresh.json'),
      JSON.stringify({ localeResults, pass: localeResults.every((r) => r.pass) }, null, 2),
    );
  }
  expect(localeResults).toHaveLength(9);
});

test('P2C.5 REF03 — initial HTTP failure then recovery on retry', async ({ page }) => {
  const counter = { hits: 0 };
  await openP2c5Dashboard(
    page,
    'en',
    'light',
    { initialFailsWith500: true, requestCounter: counter },
    { width: 1440, height: 900 },
    { requireRefreshButton: false },
  );
  await expect(page.getByRole('button', { name: /retry|again|erneut|wiederholen/i })).toBeVisible({
    timeout: 15_000,
  });
  expect(counter.hits).toBe(1);
  const retry = page.getByRole('button', { name: /retry|again|erneut/i }).first();
  await retry.click();
  await expect(page.locator('[data-testid="dashboard-manual-refresh-button"]')).toBeVisible({
    timeout: 20_000,
  });
  expect(counter.hits).toBe(2);
});

test('P2C.5 REF11 — repeated manual activation does not stack transport while inflight', async ({ page }) => {
  const counter = { hits: 0 };
  await openP2c5Dashboard(page, 'en', 'light', { delayMs: 900, requestCounter: counter });
  expect(counter.hits).toBe(1);
  const btn = page.locator('[data-testid="dashboard-manual-refresh-button"]');
  await btn.click();
  await expect(btn).toHaveAttribute('aria-busy', 'true');
  const hitsDuring = counter.hits;
  await page.evaluate(() => {
    const el = document.querySelector('[data-testid="dashboard-manual-refresh-button"]') as HTMLButtonElement | null;
    el?.click();
    el?.click();
  });
  await expect.poll(() => counter.hits).toBe(hitsDuring);
  await expect(btn).toHaveAttribute('aria-busy', 'false', { timeout: 20_000 });
  expect(counter.hits).toBe(2);
});

test('P2C.5 REF18 — reduced motion disables spin animation class effect', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openP2c5Dashboard(page, 'en', 'light', { delayMs: 500 });
  const btn = page.locator('[data-testid="dashboard-manual-refresh-button"]');
  await btn.click();
  await expect(btn).toHaveAttribute('aria-busy', 'true');
  const spin = btn.locator('svg.animate-spin');
  await expect(spin).toBeVisible();
  const motion = await spin.evaluate((el) => getComputedStyle(el).animationName);
  expect(motion === 'none' || motion === '').toBe(true);
  await expect(btn).toHaveAttribute('aria-busy', 'false', { timeout: 15_000 });
});