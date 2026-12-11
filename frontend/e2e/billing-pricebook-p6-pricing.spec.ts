import { expect, test } from '@playwright/test';
import { openMasterBillingPricing } from './billing-pricebook-p6-fixtures';

test.describe('Master billing pricebook P6 — pricing tabs', () => {
  test('desktop: products tab shows localized base plans (en)', async ({ page }) => {
    await openMasterBillingPricing(page, { subTab: 'products', locale: 'en', width: 1280, height: 900 });
    await expect(page.getByRole('heading', { name: 'Base plans' })).toBeVisible();
    await expect(page.getByText('SYNQDRIVE Rental')).toBeVisible();
    await page.getByTestId('master-pricing-tab-simulation').click();
    await expect(page.getByRole('button', { name: 'Run simulation' })).toBeVisible();
    await page.getByTestId('master-pricing-tab-stripe').click();
    await expect(page.getByTestId('master-pricing-stripe-runtime-banner')).toBeVisible();
  });

  test('mobile: sub-tab bar navigates to versions', async ({ page }) => {
    await openMasterBillingPricing(page, { subTab: 'products', locale: 'en', width: 390, height: 844 });
    await page.getByTestId('master-pricing-tab-versions').click();
    await expect(page.getByRole('button', { name: 'New version (draft)' })).toBeVisible();
  });

  test('tiers tab shows save draft (en)', async ({ page }) => {
    await openMasterBillingPricing(page, { subTab: 'tiers', locale: 'en', width: 390, height: 844 });
    await expect(page.getByRole('button', { name: 'Save draft' })).toBeVisible();
  });
});