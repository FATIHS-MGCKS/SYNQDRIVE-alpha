import { expect, test } from '@playwright/test';
import {
  openPhysicalDeviceInventoryHub,
  PDI_E2E_DEVICE_A,
} from './master-pdi-p7-fixtures';

const DESKTOP_PROJECT = 'desktop-1440';
const MOBILE_PROJECT = 'mobile-375';

test.beforeEach(({}, testInfo) => {
  const allowed = [DESKTOP_PROJECT, MOBILE_PROJECT];
  test.skip(!allowed.includes(testInfo.project.name), 'PDI P7 cert uses desktop-1440 + mobile-375');
  test.setTimeout(120_000);
});

test.describe.configure({ mode: 'serial' });

test('P7-PDI-E2E-01 — hub loads inventory surface', async ({ page }, testInfo) => {
  const width = testInfo.project.name === MOBILE_PROJECT ? 375 : 1440;
  const height = testInfo.project.name === MOBILE_PROJECT ? 812 : 900;
  await openPhysicalDeviceInventoryHub(page, '?view=device-inventory', { width, height });
  await expect(page.getByTestId('physical-device-inventory-hub')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText('PDI-E2E-0001')).toBeVisible();
});

test('P7-PDI-E2E-02 — status filter requests INSTALLED list', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== DESKTOP_PROJECT, 'filter certification on desktop-1440');
  await openPhysicalDeviceInventoryHub(page);
  await expect(page.getByTestId('physical-device-inventory-hub')).toBeVisible({ timeout: 60_000 });

  const listRequest = page.waitForRequest(
    (req) =>
      req.method() === 'GET' &&
      req.url().includes('/admin/physical-device-inventory/devices') &&
      req.url().includes('status=INSTALLED'),
  );

  const hub = page.getByTestId('physical-device-inventory-hub');
  await hub.getByRole('combobox').first().click();
  await page.getByRole('option', { name: 'Installed' }).click();
  await listRequest;

  await expect(page.getByText('PDI-E2E-0002')).toBeVisible();
});

test('P7-PDI-E2E-03 — pagination advances to page 2', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== DESKTOP_PROJECT, 'pagination certification on desktop-1440');
  await openPhysicalDeviceInventoryHub(page);
  await expect(page.getByTestId('physical-device-inventory-hub')).toBeVisible({ timeout: 60_000 });

  const pageTwoRequest = page.waitForRequest(
    (req) =>
      req.method() === 'GET' &&
      req.url().includes('/admin/physical-device-inventory/devices') &&
      req.url().includes('offset=50'),
  );
  await page.getByRole('button', { name: 'Next' }).click();
  await pageTwoRequest;
  await expect(page.getByRole('button', { name: 'Previous' })).toBeEnabled();
});

test('P7-PDI-E2E-04 — row click opens detail drawer', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== DESKTOP_PROJECT, 'drawer row open on desktop-1440');
  await openPhysicalDeviceInventoryHub(page);
  await expect(page.getByTestId('physical-device-inventory-hub')).toBeVisible({ timeout: 60_000 });
  const hub = page.getByTestId('physical-device-inventory-hub');
  await hub.getByText('PDI-E2E-0001').click();
  await expect(page).toHaveURL(new RegExp(`pdiDeviceId=${PDI_E2E_DEVICE_A}`));
  await expect(page.getByTestId('physical-device-inventory-detail-drawer')).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.locator('[data-slot="sheet-title"]')).toContainText('PDI-E2E-0001');
});

test('P7-PDI-E2E-05 — deep link opens drawer', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== DESKTOP_PROJECT, 'deep link on desktop-1440');
  const detailResponse = page.waitForResponse(
    (res) =>
      res.request().method() === 'GET' &&
      res.url().includes(`/admin/physical-device-inventory/devices/${PDI_E2E_DEVICE_A}`) &&
      res.ok(),
  );
  await openPhysicalDeviceInventoryHub(
    page,
    `?view=device-inventory&pdiDeviceId=${PDI_E2E_DEVICE_A}`,
  );
  await detailResponse;
  await expect(page.getByTestId('physical-device-inventory-detail-drawer')).toBeVisible({
    timeout: 60_000,
  });
});

test('P7-PDI-E2E-06 — mobile viewport hub and drawer', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== MOBILE_PROJECT, 'mobile certification on mobile-375');
  await openPhysicalDeviceInventoryHub(page, '?view=device-inventory', { width: 375, height: 812 });
  await expect(page.getByTestId('physical-device-inventory-hub')).toBeVisible({ timeout: 60_000 });
  const detailResponse = page.waitForResponse(
    (res) =>
      res.request().method() === 'GET' &&
      res.url().includes(`/admin/physical-device-inventory/devices/${PDI_E2E_DEVICE_A}`) &&
      res.ok(),
  );
  await page.getByText('PDI-E2E-0001').click();
  await detailResponse;
  await expect(page.getByTestId('physical-device-inventory-detail-drawer')).toBeVisible();
});