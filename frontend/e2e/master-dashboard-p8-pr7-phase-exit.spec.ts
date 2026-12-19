import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import {
  openP8FeuxScreen,
  p8FeuxScopeSelector,
  type P8FeuxScreenId,
} from './master-dashboard-p8-pr7-phase-exit-helpers';

const FEUX_SCREENS: P8FeuxScreenId[] = [
  'master.dashboard.v2.overview',
  'master.dashboard.v2.actions',
  'master.dashboard.v2.business',
  'master.dashboard.v2.technical',
];

test.beforeEach(({}, testInfo) => {
  const allowed = ['desktop-1280', 'mobile-375'];
  test.skip(!allowed.includes(testInfo.project.name), 'P8-PR7 phase exit uses desktop-1280 + mobile-375');
  test.setTimeout(120_000);
});

for (const screenId of FEUX_SCREENS) {
  test(`P8-A11Y-01 — ${screenId} axe (serious/critical) @ viewport`, async ({ page }, testInfo) => {
    const width = testInfo.project.name === 'mobile-375' ? 375 : 1280;
    const height = width < 400 ? 812 : 900;
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openP8FeuxScreen(page, screenId, { width, height });

    const scope = page.locator(p8FeuxScopeSelector(screenId));
    await expect(scope).toBeVisible();

    const results = await new AxeBuilder({ page })
      .include(p8FeuxScopeSelector(screenId))
      .disableRules(['color-contrast', 'scrollable-region-focusable', 'svg-img-alt'])
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();

    const blocking = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
    expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);
  });
}

test('P8-PR7 — hub IA smoke on mobile-375', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openP8FeuxScreen(page, 'master.dashboard.v2.overview', { width: 375, height: 812 });
  await expect(page.getByTestId('master-dashboard-v2-hub-shell')).toBeVisible();
  await expect(page.getByTestId('master-dashboard-v2-hub-tab-business')).toBeVisible();
  await page.getByTestId('master-dashboard-v2-hub-tab-business').click();
  await expect(page.getByTestId('master-dashboard-v2-hub-panel-business')).toBeVisible();
});