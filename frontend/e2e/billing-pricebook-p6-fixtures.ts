import { expect, type Page, type Route } from '@playwright/test';
import { installMasterSidebarMocks, mockMasterSidebarAdmin, seedMasterSidebarAuth } from './master-sidebar-v1-fixtures';

const BOOK_ID = 'pb-e2e-rental-01';
const VERSION_DRAFT_ID = 'pv-draft-01';
const VERSION_ACTIVE_ID = 'pv-active-01';

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
}

export async function installBillingPricebookP6Mocks(page: Page) {
  await installMasterSidebarMocks(page);

  await page.route('**/admin/billing/**', async (route) => {
    const url = route.request().url();
    const method = route.request().method();

    if (url.includes('/pricebooks/mutation-capabilities')) {
      return json(route, {
        compositeSaveDraft: true,
        draftDeleteHttp: false,
        priceVersionArchive: true,
      });
    }
    if (url.includes('/pricebooks/config')) {
      return json(route, { creatableProductKeys: ['RENTAL'] });
    }
    if (url.match(/\/pricebooks$/) && method === 'GET') {
      return json(route, [
        {
          id: BOOK_ID,
          name: 'Rental EU',
          productKey: 'RENTAL',
          currency: 'EUR',
          isDefault: true,
        },
      ]);
    }
    if (url.match(/\/pricebooks\/[^/]+$/) && method === 'GET' && !url.includes('/versions')) {
      return json(route, {
        id: BOOK_ID,
        name: 'Rental EU',
        productKey: 'RENTAL',
        currency: 'EUR',
        interval: 'MONTH',
        billingModel: 'SUBSCRIPTION',
        isDefault: true,
      });
    }
    if (url.includes('/versions') && method === 'GET') {
      return json(route, [
        {
          id: VERSION_ACTIVE_ID,
          versionNumber: 1,
          versionLabel: 'v1',
          status: 'ACTIVE',
          effectiveFrom: '2020-01-01T00:00:00.000Z',
          tierMode: 'VOLUME',
          usageCount: 2,
          tiers: [{ id: 't1', minVehicles: 1, maxVehicles: null, unitPriceCents: 1000, sortOrder: 0 }],
        },
        {
          id: VERSION_DRAFT_ID,
          versionNumber: 2,
          versionLabel: 'Draft v2',
          status: 'DRAFT',
          effectiveFrom: null,
          tierMode: 'VOLUME',
          usageCount: 0,
          tiers: [{ id: 't2', minVehicles: 1, maxVehicles: null, unitPriceCents: null, sortOrder: 0 }],
        },
      ]);
    }
    if (url.includes('/catalog-products') && method === 'GET') {
      return json(route, [
        {
          id: 'cp-rental',
          key: 'RENTAL',
          name: 'SYNQDRIVE Rental',
          productRole: 'BASE_PLAN',
          status: 'ACTIVE',
          priceBookCount: 1,
          subscriptionItemCount: 3,
        },
      ]);
    }
    if (url.includes('/stripe-mappings/') && url.includes('/status')) {
      return json(route, { runtimeStripeMode: 'TEST', mapping: null });
    }
    if (url.includes('/stripe-catalog-mappings')) {
      return json(route, []);
    }
    if (url.includes('/price-versions/') && url.includes('/usage')) {
      return json(route, { deletion: { eligible: false } });
    }
    if (url.includes('/simulate')) {
      return json(route, {
        currency: 'EUR',
        pricingModel: 'VOLUME',
        calculationStatus: 'OK',
        baseAmountCents: 1000,
        discountCents: 0,
        netCents: 1000,
        taxCents: 190,
        grossCents: 1190,
        tierLines: [],
      });
    }
    return json(route, {});
  });
}

export async function openMasterBillingPricing(
  page: Page,
  opts?: { subTab?: string; locale?: 'en' | 'de'; width?: number; height?: number },
) {
  const subTab = opts?.subTab ?? 'products';
  await seedMasterSidebarAuth(page, opts?.locale ?? 'en');
  if (opts?.width && opts?.height) {
    await page.setViewportSize({ width: opts.width, height: opts.height });
  }
  await installBillingPricebookP6Mocks(page);
  const query = new URLSearchParams({
    view: 'billing',
    masterBilling: 'pricing',
    masterBillingTab: subTab,
  });
  await page.goto(`/master?${query.toString()}`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('master-pricing-tab')).toBeVisible({ timeout: 60_000 });
}