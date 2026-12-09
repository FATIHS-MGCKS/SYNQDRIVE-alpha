import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import {
  openP2c5Dashboard,
  P2C5_REFRESH_IN_PROGRESS,
} from './master-dashboard-p2c5-refresh-helpers';

test.describe.configure({ mode: 'serial' });

test('P2C.5 REF19 mobile — manual refresh inflight indicator visible', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-390', 'mobile refresh harness');
  await openP2c5Dashboard(
    page,
    'en',
    'light',
    { delayMs: 700 },
    { width: 390, height: 844 },
  );
  const btn = page.locator('[data-testid="dashboard-manual-refresh-button"]');
  await btn.click();
  await expect(btn).toHaveAttribute('aria-busy', 'true');
  await expect(btn).toContainText(P2C5_REFRESH_IN_PROGRESS.en);
});

test('P2C.5 REF19/REF20 mobile+dark — axe on refresh control while inflight', async ({ page }, testInfo) => {
  const isMobile = testInfo.project.name === 'mobile-390';
  const isDarkDesktop = testInfo.project.name === 'desktop-1440';
  test.skip(!isMobile && !isDarkDesktop, 'P2C.5 mobile/dark refresh axe harness');
  const viewport = isMobile ? { width: 390, height: 844 } : { width: 1440, height: 900 };
  const theme = isMobile ? 'light' : 'dark';
  await openP2c5Dashboard(page, 'en', theme, { delayMs: 800 }, viewport);
  const btn = page.locator('[data-testid="dashboard-manual-refresh-button"]');
  await btn.click();
  await expect(btn).toHaveAttribute('aria-busy', 'true');
  const axe = await new AxeBuilder({ page })
    .include('[data-testid="dashboard-manual-refresh-button"]')
    .withTags(['wcag2aa'])
    .analyze();
  const serious = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(serious).toEqual([]);
  await expect(btn).toHaveAttribute('aria-busy', 'false', { timeout: 20_000 });
});