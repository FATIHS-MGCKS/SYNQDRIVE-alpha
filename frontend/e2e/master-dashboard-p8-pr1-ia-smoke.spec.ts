import { expect, test } from '@playwright/test';
import {
  installMasterSidebarMocks,
  openMasterSidebarView,
  seedMasterSidebarAuth,
} from './master-sidebar-v1-fixtures';

test.beforeEach(({ }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-1440', 'P8-PR1 IA smoke uses desktop-1440');
});

test('P8-IA-01 — dashboard defaults to Overview hub with legacy operational shell', async ({
  page,
}) => {
  await openMasterSidebarView(page, 'dashboard');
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
  await openMasterSidebarView(page, 'dashboard');
  await page.getByTestId('master-dashboard-v2-hub-tab-control-business').click();
  await expect(page).toHaveURL(/mdHub=business/);
  await expect(page.getByTestId('master-dashboard-v2-hub-panel-business')).toBeVisible();
});

test('P8-PERM-01 — billing-only user sees Overview and Business hubs only', async ({ page }) => {
  await installMasterSidebarMocks(page);
  await seedMasterSidebarAuth(page, 'en');
  await page.addInitScript(() => {
    const user = {
      id: 'billing-only-e2e',
      email: 'billing-only@synqdrive.eu',
      name: 'Billing Only',
      platformRole: 'master-billing',
      membershipRole: 'master-billing',
      organizationId: null,
      organizationName: null,
      organizationLogoUrl: null,
      permissions: {},
    };
    localStorage.setItem('synqdrive_user', JSON.stringify(user));
  });
  await page.goto('/master?view=dashboard&mdHub=technical', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('master-dashboard-v2-hub-shell')).toBeVisible();
  await expect(page.getByTestId('master-dashboard-v2-hub-tab-control-technical')).toHaveCount(0);
  await expect(page.getByTestId('master-dashboard-v2-hub-tab-control-business')).toBeVisible();
  await expect(page.getByTestId('master-dashboard-v2-hub-tab-control-overview')).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page).not.toHaveURL(/mdHub=technical/);
});