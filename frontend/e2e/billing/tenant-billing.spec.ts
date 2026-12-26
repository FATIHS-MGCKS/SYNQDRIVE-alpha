/**
 * SUB-P2-PR-050 — Tenant BillingTab smoke (PH-E-E2E, mocked API + no live Stripe).
 */
import { expect, test, type Page, type Route } from '@playwright/test';
import { installTaskMocks } from '../task-fixtures';

export const TENANT_BILLING_ORG_ID = '00000000-0000-4000-8000-00000000e2e2';

const mockTenantBillingUser = {
  id: 'user-tenant-billing-e2e',
  email: 'tenant-billing-e2e@synqdrive.eu',
  name: 'Tenant Billing E2E',
  platformRole: 'ORG_USER',
  membershipRole: 'ORG_ADMIN',
  organizationId: TENANT_BILLING_ORG_ID,
  organizationName: 'Tenant Billing E2E GmbH',
  organizationLogoUrl: null,
  permissions: {
    billing: { read: true, write: true, manage: true },
    settings: { read: true, write: true, manage: true },
  },
};

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
}

const emptyPage = { data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } };

function tenantSubscriptionOverview() {
  return {
    asOf: '2026-07-15T12:00:00.000Z',
    plan: { kind: 'RENTAL', name: 'SynqDrive Rental' },
    contract: {
      status: 'ACTIVE',
      statusLabel: 'Aktiv',
      trialEndsAt: null,
      startedAt: '2026-06-01T00:00:00.000Z',
      cancellationScheduledAt: null,
      billingInterval: 'MONTHLY',
      billingIntervalLabel: 'Monatlich',
      currentPeriodStart: '2026-07-01T00:00:00.000Z',
      currentPeriodEnd: '2026-07-31T00:00:00.000Z',
      nextPeriodStart: '2026-08-01T00:00:00.000Z',
      nextPeriodEnd: '2026-08-31T00:00:00.000Z',
    },
    pricing: {
      asOf: '2026-07-15T12:00:00.000Z',
      billableVehicleCount: 2,
      connectedVehicleCount: 3,
      appliedTier: {
        label: '1–10 Fahrzeuge',
        minVehicles: 1,
        maxVehicles: 10,
        unitPrice: { cents: 1500, currency: 'EUR', formatted: '15,00 €' },
      },
      baseAmount: { cents: 3000, currency: 'EUR', formatted: '30,00 €' },
      discounts: [],
      netAmount: { cents: 3000, currency: 'EUR', formatted: '30,00 €' },
      taxAmount: { cents: 570, currency: 'EUR', formatted: '5,70 €' },
      grossAmount: { cents: 3570, currency: 'EUR', formatted: '35,70 €' },
      taxConfigured: true,
      pricingModel: 'VOLUME',
    },
    billing: {
      nextExpectedInvoice: {
        periodStart: '2026-08-01T00:00:00.000Z',
        periodEnd: '2026-08-31T00:00:00.000Z',
        grossAmount: { cents: 3570, currency: 'EUR', formatted: '35,70 €' },
        dueAt: '2026-08-31T00:00:00.000Z',
      },
      nextChargeAt: '2026-07-31T00:00:00.000Z',
    },
    paymentMethod: {
      status: 'READY',
      statusLabel: 'Hinterlegt',
      defaultMethod: {
        type: 'CARD',
        typeLabel: 'Karte',
        brand: 'visa',
        last4: '4242',
        expMonth: 12,
        expYear: 2028,
        bankName: null,
        mandateStatusLabel: null,
      },
      asOf: '2026-07-15T12:00:00.000Z',
    },
    addOns: [],
    warnings: [],
    availableActions: [],
    sectionErrors: [],
  };
}

function tenantPaymentMethodsMock() {
  return {
    configured: true,
    stripePortalPrepared: true,
    defaultMethodId: 'pm_e2e_mock',
    paymentMethods: [
      {
        id: 'pm_e2e_mock',
        type: 'CARD',
        brand: 'visa',
        last4: '4242',
        expMonth: 12,
        expYear: 2028,
        isDefault: true,
      },
    ],
  };
}

/** CAT-03: block live Stripe; mocks only. */
export async function blockLiveStripe(page: Page) {
  await page.route('**/*stripe.com/**', (route) => route.abort('blockedbyclient'));
  await page.route('**/billing/stripe/**', async (route) => {
    if (route.request().method() === 'POST') {
      return json(route, { error: 'stripe_blocked_in_e2e' }, 403);
    }
    return route.fallback();
  });
}

export async function installTenantBillingMocks(page: Page) {
  await installTaskMocks(page);
  await blockLiveStripe(page);

  await page.route('**/api/**', async (route) => {
    const url = route.request().url();
    const method = route.request().method();

    if (method === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
    }

    if (url.includes('/auth/me') && method === 'GET') {
      return json(route, mockTenantBillingUser);
    }
    if (url.includes('/auth/memberships') && method === 'GET') {
      return json(route, {
        organizations: [
          {
            id: TENANT_BILLING_ORG_ID,
            name: mockTenantBillingUser.organizationName,
            businessType: 'RENTAL',
          },
        ],
      });
    }

    if (url.includes('/billing/subscription/overview') && method === 'GET') {
      return json(route, tenantSubscriptionOverview());
    }
    if (url.includes('/billing/subscription/tariff') && method === 'GET') {
      return json(route, { tiers: [], currency: 'EUR' });
    }
    if (url.includes('/billing/billable-vehicles/list') && method === 'GET') {
      return json(route, emptyPage);
    }
    if (url.includes('/billing/vehicle-billing/changes') && method === 'GET') {
      return json(route, emptyPage);
    }
    if (url.includes('/billing/invoices') && method === 'GET') {
      return json(route, emptyPage);
    }
    if (url.includes('/billing/payment-methods') && method === 'GET') {
      return json(route, tenantPaymentMethodsMock());
    }

    if (url.includes('/api/') && method === 'GET') {
      return json(route, { data: [], items: [], meta: { total: 0 } });
    }

    return route.fallback();
  });
}

export async function openTenantBillingTab(
  page: Page,
  opts?: { billingSubTab?: string; locale?: 'de' | 'en' },
) {
  const billingSubTab = opts?.billingSubTab ?? 'overview';
  const locale = opts?.locale ?? 'de';

  await page.addInitScript(
    ({ token, user, loc }) => {
      localStorage.setItem('synqdrive_token', token);
      localStorage.setItem('synqdrive_user', JSON.stringify(user));
      localStorage.setItem('synqdrive.locale', loc);
      sessionStorage.setItem('synqdrive_rental_on_settings', '1');
      sessionStorage.setItem('synqdrive_rental_settings_tab', 'billing');
    },
    {
      token: 'tenant-billing-e2e-token',
      user: mockTenantBillingUser,
      loc: locale,
    },
  );

  await installTenantBillingMocks(page);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });

  const query = new URLSearchParams({ billingSubTab });
  await page.goto(`/rental?${query.toString()}`, { waitUntil: 'domcontentloaded' });

  if (page.url().includes('/login')) {
    throw new Error(`Expected rental shell but landed on login: ${page.url()}`);
  }

  await Promise.all([
    page.waitForResponse(
      (res) => res.url().includes('/billing/subscription/overview') && res.ok(),
      { timeout: 60_000 },
    ),
    page.waitForResponse(
      (res) => res.url().includes('/billing/payment-methods') && res.ok(),
      { timeout: 60_000 },
    ),
  ]);

  await expect(page.getByRole('heading', { name: 'Abrechnung & Abo', exact: true })).toBeVisible({
    timeout: 45_000,
  });
}

test.describe.configure({ timeout: 120_000 });

test.describe('SUB-P2-PR-050 — Tenant BillingTab', () => {
  test.beforeEach(({ }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-1280', 'Tenant billing E2E runs on desktop-1280 only');
  });

  test('overview tab smoke (mocked billing APIs)', async ({ page }) => {
    await openTenantBillingTab(page, { billingSubTab: 'overview' });
    await expect(page.getByTestId('tenant-billing-overview-tab')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('SynqDrive Rental')).toBeVisible();
    await expect(page.getByText('35,70 €').first()).toBeVisible();
  });

  test('payment-method tab smoke without live Stripe (CAT-03)', async ({ page }) => {
    const forbiddenStripeCalls: string[] = [];
    page.on('request', (req) => {
      const url = req.url();
      if (url.includes('stripe.com') || url.includes('/billing/stripe/setup-intent')) {
        forbiddenStripeCalls.push(url);
      }
    });

    await openTenantBillingTab(page, { billingSubTab: 'payment-method' });
    await expect(page.getByTestId('tenant-payment-method-tab')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(/4242/)).toBeVisible();

    expect(forbiddenStripeCalls).toEqual([]);
  });
});