import { expect, test } from '@playwright/test';
import { openP2c5Dashboard } from './master-dashboard-p2c5-refresh-helpers';
import { installMasterSidebarMocks } from './master-sidebar-v1-fixtures';

test.beforeEach(({ }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-1440', 'P8-PR1 IA smoke uses desktop-1440');
  test.setTimeout(120_000);
});

test.describe.configure({ mode: 'serial' });

test('P8-IA-01 — dashboard defaults to Overview hub with legacy operational shell', async ({
  page,
}) => {
  await openP2c5Dashboard(page, 'en', 'light', undefined, { width: 1440, height: 900 });
  await expect(page.getByTestId('master-dashboard-v2-hub-shell')).toBeVisible();
  await expect(page.getByTestId('master-dashboard-v2-hub-tab-control-overview')).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.getByTestId('master-dashboard-v2-hub-panel-overview')).toBeVisible();
  await expect(page.locator('[data-testid="dashboard-manual-refresh-button"]')).toBeVisible();
  await expect(page).not.toHaveURL(/mdHub=/);
});

test('P8-IA-01 — hub navigation updates mdHub query param', async ({ page }) => {
  await openP2c5Dashboard(page, 'en', 'light', undefined, { width: 1440, height: 900 });
  await page.getByTestId('master-dashboard-v2-hub-tab-control-business').click();
  await expect(page).toHaveURL(/mdHub=business/);
  await expect(page.getByTestId('master-dashboard-v2-hub-panel-business')).toBeVisible();
});

test('P8-PERM-01 — billing-only user sees Overview and Business hubs only', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await installMasterSidebarMocks(page);
  await page.addInitScript(() => {
    localStorage.setItem('synqdrive_token', 'master-sidebar-e2e-token');
    localStorage.setItem(
      'synqdrive_user',
      JSON.stringify({
        id: 'billing-only-e2e',
        email: 'billing-only@synqdrive.eu',
        name: 'Billing Only',
        platformRole: 'master-billing',
        platformPermissions: ['master-billing'],
        membershipRole: 'master-billing',
        organizationId: null,
        organizationName: null,
        organizationLogoUrl: null,
        permissions: {},
      }),
    );
    localStorage.setItem('synqdrive.locale', 'en');
    localStorage.setItem('synqdrive-theme-preference', 'light');
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const mfaStatus = page.waitForResponse(
    (res) => res.url().includes('/account/mfa/status') && res.ok(),
    { timeout: 60_000 },
  );
  await page.goto('/master?view=dashboard&mdHub=technical', { waitUntil: 'domcontentloaded' });
  await mfaStatus;
  await expect(page.getByRole('main', { name: 'Master Admin' })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId('master-dashboard-v2-hub-shell')).toBeVisible();
  await expect(page.getByTestId('master-dashboard-v2-hub-tab-control-technical')).toHaveCount(0);
  await expect(page.getByTestId('master-dashboard-v2-hub-tab-control-business')).toBeVisible();
  await expect(page.getByTestId('master-dashboard-v2-hub-tab-control-overview')).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page).not.toHaveURL(/mdHub=technical/);
});