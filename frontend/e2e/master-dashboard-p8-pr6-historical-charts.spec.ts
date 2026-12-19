import { expect, test } from '@playwright/test';
import { masterDashboardV2EnvelopeTechnicalReadyFixture } from '../src/master/dashboard-v2/technical/master-dashboard-v2-technical.fixture';
import {
  installMasterDashboardV2HistoricalRoutes,
  waitForMasterDashboardV2HistoricalTrendResponse,
} from './master-dashboard-p8-pr6-historical-helpers';
import { waitForMasterDashboardV2EnvelopeResponse } from './master-dashboard-p8-pr2-executive-helpers';
import { openP2c5Dashboard } from './master-dashboard-p2c5-refresh-helpers';

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-1280', 'P8-PR6 Historical charts uses desktop-1280');
  test.setTimeout(120_000);
});

test('P8-PR6 — Technical hub renders historical trend chart', async ({ page }) => {
  const envelope = masterDashboardV2EnvelopeTechnicalReadyFixture();
  const envelopeReady = waitForMasterDashboardV2EnvelopeResponse(page);
  await openP2c5Dashboard(page, 'en', 'light', { readModelV2Envelope: envelope }, { width: 1280, height: 900 });
  await installMasterDashboardV2HistoricalRoutes(page);
  const trendReady = waitForMasterDashboardV2HistoricalTrendResponse(page);
  await page.getByTestId('master-dashboard-v2-hub-tab-technical').click();
  await envelopeReady;
  await trendReady;
  await expect(page.getByTestId('master-dashboard-v2-historical-chart-fleet-vehicle-count-daily')).toBeVisible({
    timeout: 15_000,
  });
});

test('P8-UX-01 — overview hub still reachable with historical charts loaded', async ({ page }) => {
  const envelope = masterDashboardV2EnvelopeTechnicalReadyFixture();
  await openP2c5Dashboard(page, 'en', 'light', { readModelV2Envelope: envelope }, { width: 1280, height: 900 });
  await installMasterDashboardV2HistoricalRoutes(page);
  await page.getByTestId('master-dashboard-v2-hub-tab-technical').click();
  await page.getByTestId('master-dashboard-v2-hub-tab-overview').click();
  await expect(page.getByTestId('master-dashboard-v2-hub-panel-overview')).toBeVisible();
});