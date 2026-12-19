import { expect, test } from '@playwright/test';
import { openConnectedVehiclesHub } from './master-connected-vehicles-p7-fixtures';

test.beforeEach(({ }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-1440', 'HM-P7 hub smoke uses desktop-1440');
  test.setTimeout(120_000);
});

test.describe.configure({ mode: 'serial' });

test('P7-CV-E2E-01 — overview hub shows registration CTA and add menu', async ({ page }) => {
  await openConnectedVehiclesHub(page);
  await expect(page.getByTestId('connected-vehicles-hub')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId('cv-overview-register-cta')).toBeVisible();
  await expect(page.getByTestId('cv-add-vehicle-menu')).toBeVisible();
});

test('P7-CV-E2E-02 — High Mobility subview renders under hub tab', async ({ page }) => {
  await openConnectedVehiclesHub(page);
  await page.getByTestId('connected-vehicles-hub-tab-highMobility').click();
  await expect(page).toHaveURL(/cvSection=highMobility/);
  await expect(page.getByTestId('cv-hm-subview')).toBeVisible({ timeout: 60_000 });
});

test('P7-CV-E2E-03 — legacy high-mobility view redirects into HM section', async ({ page }) => {
  await openConnectedVehiclesHub(page, '?view=high-mobility');
  await expect(page.getByTestId('cv-legacy-hm-notice')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId('cv-hm-subview')).toBeVisible();
});