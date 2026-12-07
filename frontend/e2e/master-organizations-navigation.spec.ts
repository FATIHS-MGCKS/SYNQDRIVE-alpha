/**
 * Master Admin organizations list ↔ detail navigation (mandatory regression matrix).
 */
import { expect, test, type Page } from '@playwright/test';
import {
  installMasterSidebarMocks,
  openMasterSidebarView,
  seedMasterSidebarAuth,
} from './master-sidebar-v1-fixtures';

export const ORG_NAV_A = '00000000-0000-4000-8000-0000000000a1';
export const ORG_NAV_B = '00000000-0000-4000-8000-0000000000b2';

const ORG_NAME_A = 'Org Nav Alpha GmbH';
const ORG_NAME_B = 'Org Nav Beta GmbH';

function billingSubscriptionDetail(orgId: string, companyName: string) {
  const now = new Date().toISOString();
  return {
    organizationId: orgId,
    companyName,
    organizationStatus: 'ACTIVE',
    subscriptionId: 'sub-e2e-1',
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
    nextChargeAt: null,
    currentPeriodEnd: null,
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
    billableVehicleCount: 1,
    connectedVehicleCount: 1,
    projectedMonthlyAmountCents: 0,
    priceVersionId: null,
    priceVersionLabel: null,
    priceBookName: null,
    stripeCustomerId: null,
    stripeSubscriptionId: null,
    openDriftCount: 0,
    lastFailedPaymentAt: null,
    lastInvoice: null,
  };
}

function operationalRow(id: string, companyName: string) {
  const now = new Date().toISOString();
  return {
    id,
    companyName,
    shortCode: null,
    businessType: 'RENTAL',
    businessTypeLabel: 'Vermietung',
    city: 'Berlin',
    country: 'DE',
    orgStatus: 'ACTIVE',
    orgStatusLabel: 'Aktiv',
    subscriptionStatus: 'ACTIVE',
    subscriptionStatusLabel: 'Aktiv',
    billingHealth: 'ok' as const,
    syncStatus: 'SYNCED',
    paymentMethodStatus: 'ok',
    connectedVehicleCount: 1,
    billableVehicleCount: 1,
    activeMembershipCount: 1,
    tariffLabel: null,
    nextChargeAt: null,
    openAmountCents: 0,
    warnings: [],
    attention: { severity: 'none' as const, reasons: [], primaryReason: null, reasonCount: 0 },
    connectivityHealth: 'ok' as const,
    lastActiveAt: now,
    createdAt: now,
    paymentsEnabled: true,
    contactEmail: 'alpha@example.com',
    integrations: [],
    connectivity: {
      organizationId: id,
      generatedAt: now,
      dimoLinkedVehicles: 0,
      freshness: { live: 0, standby: 0, signal_delayed: 0, offline: 0, no_signal: 0 },
      health: 'ok' as const,
    },
  };
}

async function registerOrganizationsOperationalRoutes(page: Page) {
  await page.route('**/admin/organizations/**', async (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    const url = route.request().url();
    if (/\/organizations\/operational(\?|$)/.test(url)) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: [operationalRow(ORG_NAV_A, ORG_NAME_A), operationalRow(ORG_NAV_B, ORG_NAME_B)],
          meta: { total: 2, page: 1, limit: 25, totalPages: 1 },
        }),
      });
    }
    const detailMatch = url.match(/\/organizations\/([^/?]+)\/operational(\?|$)/);
    if (detailMatch) {
      const id = decodeURIComponent(detailMatch[1]);
      const name = id === ORG_NAV_B ? ORG_NAME_B : ORG_NAME_A;
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(operationalRow(id, name)),
      });
    }
    return route.fallback();
  });
}

async function installOrganizationsNavMocks(page: Page) {
  await installMasterSidebarMocks(page);
  await registerOrganizationsOperationalRoutes(page);
}

async function openOrganizationsList(page: Page, viewport: { width: number; height: number }) {
  await seedMasterSidebarAuth(page);
  await installOrganizationsNavMocks(page);
  await page.setViewportSize(viewport);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const mfaStatus = page.waitForResponse(
    (res) => res.url().includes('/account/mfa/status') && res.ok(),
    { timeout: 60_000 },
  );
  const operationalList = page.waitForResponse(
    (res) => res.url().includes('/organizations/operational') && res.ok(),
    { timeout: 60_000 },
  );
  await page.goto('/master?view=organizations', { waitUntil: 'domcontentloaded' });
  await mfaStatus;
  await operationalList;
  await expect(page.getByRole('main', { name: 'Master Admin' })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('heading', { name: 'Organisationen', exact: true })).toBeVisible({
    timeout: 30_000,
  });
}

function listOrgButton(page: Page, name: string) {
  return page.getByRole('button').filter({ hasText: name });
}

function tableOrgRow(page: Page, name: string) {
  return page.getByRole('row').filter({ hasText: name });
}

async function openOrgFromList(page: Page, name: string) {
  const width = page.viewportSize()?.width ?? 1280;
  if (width >= 768) {
    await tableOrgRow(page, name).click();
  } else {
    await listOrgButton(page, name).click();
  }
}

async function assertOrgDetail(page: Page, orgId: string, companyName: string) {
  await expect(page).toHaveURL(new RegExp(`orgId=${orgId}`));
  await expect(page.getByRole('button', { name: 'Zurück zu Organisationen' })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole('heading', { name: companyName })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Organisationen', exact: true })).not.toBeVisible();
}

async function assertOrgList(page: Page) {
  await expect(page).toHaveURL(/view=organizations/);
  await expect(page).not.toHaveURL(/orgId=/);
  await expect(page.getByRole('heading', { name: 'Organisationen', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Zurück zu Organisationen' })).not.toBeVisible();
}

test.describe.configure({ timeout: 120_000 });

test.describe('Master organizations list ↔ detail navigation', () => {
  test('list → detail → list (viewport from project)', async ({ page }, testInfo) => {
    const width = testInfo.project.use.viewport?.width ?? 375;
    const height = testInfo.project.use.viewport?.height ?? 812;
    await openOrganizationsList(page, { width, height });

    await openOrgFromList(page, ORG_NAME_A);
    await assertOrgDetail(page, ORG_NAV_A, ORG_NAME_A);

    await page.getByRole('button', { name: 'Zurück zu Organisationen' }).click();
    await assertOrgList(page);
  });

  test('org A → list → org B without refresh', async ({ page }, testInfo) => {
    const width = testInfo.project.use.viewport?.width ?? 375;
    const height = testInfo.project.use.viewport?.height ?? 812;
    await openOrganizationsList(page, { width, height });

    await openOrgFromList(page, ORG_NAME_A);
    await assertOrgDetail(page, ORG_NAV_A, ORG_NAME_A);
    await page.getByRole('button', { name: 'Zurück zu Organisationen' }).click();
    await assertOrgList(page);

    await openOrgFromList(page, ORG_NAME_B);
    await assertOrgDetail(page, ORG_NAV_B, ORG_NAME_B);
  });

  test('repeated list ↔ detail without refresh', async ({ page }, testInfo) => {
    const width = testInfo.project.use.viewport?.width ?? 375;
    const height = testInfo.project.use.viewport?.height ?? 812;
    await openOrganizationsList(page, { width, height });
    for (let i = 0; i < 2; i += 1) {
      await openOrgFromList(page, ORG_NAME_A);
      await assertOrgDetail(page, ORG_NAV_A, ORG_NAME_A);
      await page.getByRole('button', { name: 'Zurück zu Organisationen' }).click();
      await assertOrgList(page);
    }
  });

  test('direct deep link opens detail', async ({ page }, testInfo) => {
    const width = testInfo.project.use.viewport?.width ?? 375;
    const height = testInfo.project.use.viewport?.height ?? 812;
    await seedMasterSidebarAuth(page);
    await installOrganizationsNavMocks(page);
    await page.setViewportSize({ width, height });
    const mfaStatus = page.waitForResponse(
      (res) => res.url().includes('/account/mfa/status') && res.ok(),
      { timeout: 60_000 },
    );
    const operationalDetail = page.waitForResponse(
      (res) => res.url().includes(`${ORG_NAV_A}/operational`) && res.ok(),
      { timeout: 60_000 },
    );
    await page.goto(
      `/master?view=organizations&orgId=${encodeURIComponent(ORG_NAV_A)}&orgTab=overview`,
      { waitUntil: 'domcontentloaded' },
    );
    await mfaStatus;
    await operationalDetail;
    await assertOrgDetail(page, ORG_NAV_A, ORG_NAME_A);
  });

  test('page refresh on detail preserves org', async ({ page }, testInfo) => {
    const width = testInfo.project.use.viewport?.width ?? 375;
    const height = testInfo.project.use.viewport?.height ?? 812;
    await openOrganizationsList(page, { width, height });
    await openOrgFromList(page, ORG_NAME_A);
    await assertOrgDetail(page, ORG_NAV_A, ORG_NAME_A);
    const mfaAfterReload = page.waitForResponse(
      (res) => res.url().includes('/account/mfa/status') && res.ok(),
      { timeout: 60_000 },
    );
    await page.reload({ waitUntil: 'domcontentloaded' });
    await mfaAfterReload;
    await assertOrgDetail(page, ORG_NAV_A, ORG_NAME_A);
  });

  test('browser back and forward', async ({ page }, testInfo) => {
    const width = testInfo.project.use.viewport?.width ?? 375;
    const height = testInfo.project.use.viewport?.height ?? 812;
    await openOrganizationsList(page, { width, height });
    await openOrgFromList(page, ORG_NAME_A);
    await assertOrgDetail(page, ORG_NAV_A, ORG_NAME_A);

    await page.goBack();
    await assertOrgList(page);

    await page.goForward();
    await assertOrgDetail(page, ORG_NAV_A, ORG_NAME_A);
  });

  test('cross-hub drilldown from billing opens org detail', async ({ page }) => {
    await seedMasterSidebarAuth(page);
    await installOrganizationsNavMocks(page);
    await page.route('**/admin/billing/**', async (route) => {
      if (route.request().method() !== 'GET') {
        return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
      }
      const url = route.request().url();
      if (url.match(/\/subscriptions\/operational\/[^/?]+/)) {
        const orgId = decodeURIComponent(url.split('/subscriptions/operational/')[1]?.split(/[?]/)[0] ?? '');
        const name = orgId === ORG_NAV_B ? ORG_NAME_B : ORG_NAME_A;
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(billingSubscriptionDetail(orgId, name)),
        });
      }
      if (url.includes('/subscriptions/operational')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: [billingSubscriptionDetail(ORG_NAV_A, ORG_NAME_A)],
            meta: { total: 1, page: 1, limit: 25, totalPages: 1 },
          }),
        });
      }
      if (url.includes('/overview/operational')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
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
          }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({}),
      });
    });
    await page.setViewportSize({ width: 1280, height: 800 });
    const mfaStatus = page.waitForResponse(
      (res) => res.url().includes('/account/mfa/status') && res.ok(),
      { timeout: 60_000 },
    );
    await page.goto('/master?view=billing&masterBilling=subscriptions', { waitUntil: 'domcontentloaded' });
    await mfaStatus;
    await tableOrgRow(page, ORG_NAME_A).click();
    await expect(page.getByTestId('master-billing-subscription-detail')).toBeVisible({ timeout: 30_000 });
    const orgOperationalDetail = page.waitForResponse(
      (res) => res.url().includes(`${ORG_NAV_A}/operational`) && res.ok(),
      { timeout: 60_000 },
    );
    await page.getByRole('button', { name: 'Organisation anzeigen' }).click();
    await orgOperationalDetail;
    await assertOrgDetail(page, ORG_NAV_A, ORG_NAME_A);
  });

  test('billing query params load after organizations round trip', async ({ page }) => {
    await seedMasterSidebarAuth(page);
    await installOrganizationsNavMocks(page);
    await page.route('**/admin/billing/**', async (route) => {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ organizations: [], subscriptions: [], overview: {} }),
      });
    });
    await page.setViewportSize({ width: 1280, height: 800 });
    await openOrganizationsList(page, { width: 1280, height: 800 });
    await openOrgFromList(page, ORG_NAME_A);
    await assertOrgDetail(page, ORG_NAV_A, ORG_NAME_A);
    await page.getByRole('button', { name: 'Zurück zu Organisationen' }).click();
    await assertOrgList(page);
    const mfaStatus = page.waitForResponse(
      (res) => res.url().includes('/account/mfa/status') && res.ok(),
      { timeout: 60_000 },
    );
    await page.goto(
      '/master?view=billing&masterBilling=subscriptions&masterBillingTab=overview',
      { waitUntil: 'domcontentloaded' },
    );
    await mfaStatus;
    await expect(page).toHaveURL(/masterBilling=subscriptions/);
    await expect(page).toHaveURL(/masterBillingTab=overview/);
  });
});