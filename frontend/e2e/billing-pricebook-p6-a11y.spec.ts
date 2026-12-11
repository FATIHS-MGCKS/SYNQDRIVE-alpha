import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { openMasterBillingPricing } from './billing-pricebook-p6-fixtures';

test.describe('Master billing pricebook P6 — accessibility', () => {
  test('pricing surface passes axe (critical/serious)', async ({ page }) => {
    await openMasterBillingPricing(page, { subTab: 'products', locale: 'en', width: 1280, height: 900 });
    const results = await new AxeBuilder({ page })
      .include('[data-testid="master-pricing-tab"]')
      .disableRules(['color-contrast', 'scrollable-region-focusable'])
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    const critical = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
    expect(critical).toEqual([]);
  });

  test('sub-tab bar exposes tab roles', async ({ page }) => {
    await openMasterBillingPricing(page, { locale: 'en' });
    const tablist = page.getByTestId('master-pricing-subtab-bar');
    await expect(tablist).toHaveAttribute('role', 'tablist');
    await expect(page.getByTestId('master-pricing-tab-products')).toHaveAttribute('role', 'tab');
  });
});