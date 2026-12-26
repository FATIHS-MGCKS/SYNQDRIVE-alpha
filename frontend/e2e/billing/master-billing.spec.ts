/**
 * SUB-P2-PR-050 — Master Admin org billing happy path (PH-E-E2E, mocked API).
 */
import { expect, test, type Page, type Route } from '@playwright/test';
import { installMasterSidebarMocks, seedMasterSidebarAuth } from '../master-sidebar-v1-fixtures';

export const MASTER_BILLING_ORG_ID = '00000000-0000-4000-8000-00000000e2e1';
const MASTER_BILLING_ORG_NAME = 'SUB E2E Billing GmbH';

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
}

function subscriptionOperationalDetail(organizationId: string, companyName: string) {
  const now = new Date().toISOString();
  return {
    organizationId,
    companyName,
    organizationStatus: 'ACTIVE',
    subscriptionId: 'sub-e2e-master-billing',
    domainStatus: 'ACTIVE',
    domainStatusLabel: 'Aktiv',
    productKey: 'RENTAL',
    tariffLabel: 'Business',
    billingHealth: 'ok' as const,
    reconciliationHealth: 'ok' as const,
    syncStatus: 'SYNCED' as const,
    paymentMethodStatus: 'ok',
    trial: {
      source: 'NONE' as const,
      active: false,
      startedAt: null,
      endsAt: null,
      daysRemaining: null,
      conversionState: 'NONE' as const,
    },
    nextChargeAt: now,
    currentPeriodEnd: now,
    cancelAtPeriodEnd: false,
    openAmountCents: 0,
    attention: {
      severity: 'none' as const,
      reasons: [],
      primaryReason: null,
      reasonCount: 0,
      detectedAt: null,
    },
    warnings: [],
    lockVersion: 1,
    updatedAt: now,
    startedAt: now,
    cancelAt: null,
    billingAnchorDay: 1,
    billableVehicleCount: 2,
    connectedVehicleCount: 3,
    projectedMonthlyAmountCents: 3570,
    priceVersionId: 'pv-e2e',
    priceVersionLabel: 'v1',
    priceBookName: 'Rental EU',
    stripeCustomerId: null,
    stripeSubscriptionId: null,
    openDriftCount: 0,
    lastFailedPaymentAt: null,
    lastInvoice: null,
  };
}

function commercialReadState(organizationId: string) {
  return {
    organizationId,
    entitlement: {
      status: 'ACTIVE',
      subscriptionStatus: 'ACTIVE',
      active: true,
      inGracePeriod: false,
    },
    contract: {
      subscriptionId: 'sub-e2e-master-billing',
      status: 'ACTIVE',
      cancelAtPeriodEnd: false,
    },
    dunning: {
      active: false,
      phase: 'NONE',
      inProductiveGrace: false,
    },
    sectionErrors: [],
  };
}

export async function installMasterOrgBillingMocks(page: Page) {
  await installMasterSidebarMocks(page);

  await page.route('**/admin/billing/**', async (route) => {
    if (route.request().method() !== 'GET') {
      return json(route, {});
    }
    const url = route.request().url();

    if (url.includes('/overview/operational')) {
      return json(route, {
        billingHealth: 'healthy',
        billingHealthLabel: 'OK',
        activeSubscriptions: 1,
        trialingSubscriptions: 0,
        pastDueSubscriptions: 0,
        openReconciliationDrifts: 0,
        failedPayments: 0,
        trialsExpiringCount: 0,
        webhookFailures: 0,
        missingPaymentMethods: 0,
        openInvoices: 0,
        reconciliationLastRunAt: null,
        lastSuccessfulWebhookAt: null,
        loadedAt: new Date().toISOString(),
        mrr: null,
        arr: null,
        mrrIncomplete: true,
        mrrIncompleteReason: 'e2e',
      });
    }

    if (url.includes('/attention-queue')) {
      return json(route, {
        data: [],
        meta: { total: 0, page: 1, limit: 25, totalPages: 0 },
      });
    }

    if (url.match(/\/subscriptions\/operational\/[^/?]+/)) {
      const orgId = decodeURIComponent(url.split('/subscriptions/operational/')[1]?.split(/[?]/)[0] ?? '');
      return json(route, subscriptionOperationalDetail(orgId, MASTER_BILLING_ORG_NAME));
    }

    if (url.includes('/subscriptions/operational')) {
      return json(route, {
        data: [subscriptionOperationalDetail(MASTER_BILLING_ORG_ID, MASTER_BILLING_ORG_NAME)],
        meta: { total: 1, page: 1, limit: 25, totalPages: 1 },
      });
    }

    if (url.includes('/commercial-read-state')) {
      return json(route, commercialReadState(MASTER_BILLING_ORG_ID));
    }

    return json(route, {});
  });
}

async function openMasterBillingSubscriptions(page: Page) {
  await seedMasterSidebarAuth(page, 'de');
  await installMasterOrgBillingMocks(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });

  const mfaStatus = page.waitForResponse(
    (res) => res.url().includes('/account/mfa/status') && res.ok(),
    { timeout: 60_000 },
  );
  const subscriptionsList = page.waitForResponse(
    (res) => res.url().includes('/subscriptions/operational') && res.ok(),
    { timeout: 60_000 },
  );

  await page.goto('/master?view=billing&masterBilling=subscriptions', { waitUntil: 'domcontentloaded' });
  await mfaStatus;
  await subscriptionsList;
  await expect(page.getByRole('main', { name: 'Master Admin' })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId('master-billing-subscriptions')).toBeVisible({ timeout: 30_000 });
}

test.describe.configure({ timeout: 120_000 });

test.describe('SUB-P2-PR-050 — Master org billing', () => {
  test.beforeEach(({ }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-1280', 'Master billing E2E runs on desktop-1280 only');
  });

  test('subscriptions list → detail happy path (mocked billing API)', async ({ page }) => {
    await openMasterBillingSubscriptions(page);

    await expect(page.getByRole('row').filter({ hasText: MASTER_BILLING_ORG_NAME })).toBeVisible();
    const detailResponse = page.waitForResponse(
      (res) =>
        res.url().includes(`/subscriptions/operational/${MASTER_BILLING_ORG_ID}`) && res.ok(),
      { timeout: 60_000 },
    );
    await page.getByRole('row').filter({ hasText: MASTER_BILLING_ORG_NAME }).click();
    await detailResponse;

    await expect(page.getByTestId('master-billing-subscription-detail')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(MASTER_BILLING_ORG_NAME).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Zurueck' })).toBeVisible();
  });
});