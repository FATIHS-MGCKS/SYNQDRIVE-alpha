import type { Page } from '@playwright/test';
import {
  MASTER_DASHBOARD_V2_HISTORICAL_FIXTURE_ORG_ID,
  masterDashboardV2HistoricalFleetVehicleSeriesFixture,
} from '../src/master/dashboard-v2/historical/master-dashboard-v2-historical.fixture';
import type { MasterDashboardV2HistoricalSeriesV1 } from '../src/master/dashboard-v2/historical/master-dashboard-v2-historical.types';

const TREND_PATH = /\/api\/v1\/admin\/dashboard\/read-model\/v2\/historical\/trend/;
const ORG_LIST_PATH = /\/api\/v1\/admin\/organizations(\?|$)/;

/** Register after installMasterSidebarMocks so handlers win over the sidebar api catch-all route. */
export function installMasterDashboardV2HistoricalRoutes(
  page: Page,
  options?: {
    trendSeries?: MasterDashboardV2HistoricalSeriesV1;
    organizationId?: string;
  },
) {
  const trendSeries = options?.trendSeries ?? masterDashboardV2HistoricalFleetVehicleSeriesFixture();
  const organizationId = options?.organizationId ?? MASTER_DASHBOARD_V2_HISTORICAL_FIXTURE_ORG_ID;

  const orgRoute = page.route(ORG_LIST_PATH, async (route) => {
    if (route.request().method() !== 'GET') {
      await route.fallback();
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: [{ id: organizationId, name: 'Fixture Org' }],
        meta: { total: 1 },
      }),
    });
  });

  const trendRoute = page.route(TREND_PATH, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(trendSeries),
    });
  });

  return Promise.all([orgRoute, trendRoute]);
}

export function waitForMasterDashboardV2HistoricalTrendResponse(page: Page) {
  return page.waitForResponse((res) => TREND_PATH.test(res.url()) && res.ok(), { timeout: 60_000 });
}