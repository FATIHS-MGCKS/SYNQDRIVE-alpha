import { expect, test } from '@playwright/test';
import { masterDashboardV2EnvelopeExecutiveReadyFixture } from '../src/master/dashboard-v2/executive/master-dashboard-v2-executive.fixture';
import { openP2c5Dashboard, operationalRouteHandler } from './master-dashboard-p2c5-refresh-helpers';

test.beforeEach(({}, testInfo) => {
  const allowed = ['desktop-1280', 'mobile-375'];
  test.skip(!allowed.includes(testInfo.project.name), 'P8-PR2 executive KPI uses desktop-1280 + mobile-375');
  test.setTimeout(120_000);
});

async function installExecutiveEnvelopeRoute(page: import('@playwright/test').Page) {
  const body = masterDashboardV2EnvelopeExecutiveReadyFixture();
  await page.route('**/admin/dashboard/read-model/v2/envelope', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(body),
    });
  });
}

test('P8-FEUX-01 / P8-UX-01 — Overview hub renders executive KPI strip from v2 envelope', async ({
  page,
}) => {
  await operationalRouteHandler(page);
  await installExecutiveEnvelopeRoute(page);
  const width = page.viewportSize()?.width ?? 1280;
  const height = width < 400 ? 812 : 900;
  await openP2c5Dashboard(page, 'en', 'light', undefined, { width, height });
  const panel = page.getByTestId('master-dashboard-v2-executive-kpi');
  await expect(panel).toBeVisible();
  await expect(panel).toHaveAttribute('data-feux-screen-id', 'master.dashboard.v2.overview');
  await expect(page.getByTestId('master-dashboard-v2-executive-metric-active-orgs')).toContainText('42');
  await expect(page.getByTestId('master-dashboard-v2-executive-metric-attention-count')).toContainText(
    '2',
  );
  await expect(page.getByTestId('master-dashboard-v2-executive-attention-item-org-2')).toBeVisible();
});

test('P8-UX-02 — executive active org metric aligns with legacy dashboard business context', async ({
  page,
}) => {
  const envelope = masterDashboardV2EnvelopeExecutiveReadyFixture();
  const activeOrgs = envelope.sections.executive?.payload?.kpis.activeOrganizations.value ?? 0;
  await installExecutiveEnvelopeRoute(page);
  await page.route('**/admin/dashboard/operational', async (route) => {
    const { productionOperationalDashboardFixture } = await import(
      '../src/master/dashboard/master-dashboard-fixtures'
    );
    const operational = productionOperationalDashboardFixture({ overallStatus: 'healthy' });
    operational.businessContext.activeOrganizations = activeOrgs;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(operational),
    });
  });
  const width = page.viewportSize()?.width ?? 1280;
  await openP2c5Dashboard(page, 'en', 'light', undefined, { width, height: 900 });
  const executiveMetric = page.getByTestId('master-dashboard-v2-executive-metric-active-orgs');
  await expect(executiveMetric).toContainText(String(activeOrgs));
});