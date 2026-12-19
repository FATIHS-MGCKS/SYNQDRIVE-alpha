import { expect, test } from '@playwright/test';
import { masterDashboardV2EnvelopeBusinessReadyFixture } from '../src/master/dashboard-v2/business/master-dashboard-v2-business.fixture';
import { waitForMasterDashboardV2EnvelopeResponse } from './master-dashboard-p8-pr2-executive-helpers';
import { openP2c5Dashboard } from './master-dashboard-p2c5-refresh-helpers';

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-1280', 'P8-PR4 Business hub uses desktop-1280');
  test.setTimeout(120_000);
});

test('P8-PR4 — Business hub renders financial and organization KPIs', async ({ page }) => {
  const envelope = masterDashboardV2EnvelopeBusinessReadyFixture();
  const envelopeReady = waitForMasterDashboardV2EnvelopeResponse(page);
  await openP2c5Dashboard(page, 'en', 'light', { readModelV2Envelope: envelope }, { width: 1280, height: 900 });
  await page.getByTestId('master-dashboard-v2-hub-tab-business').click();
  await envelopeReady;
  const panel = page.getByTestId('master-dashboard-v2-hub-panel-business');
  await expect(panel).toBeVisible();
  await expect(panel).toHaveAttribute('data-feux-screen-id', 'master.dashboard.v2.business');
  await expect(page.getByTestId('master-dashboard-v2-business-metric-mrr')).toContainText('12,500', {
    timeout: 15_000,
  });
  await expect(page.getByTestId('master-dashboard-v2-business-metric-orgs-active')).toContainText('98', {
    timeout: 15_000,
  });
});

test('P8-UX-01 — overview hub still reachable from business hub', async ({ page }) => {
  const envelope = masterDashboardV2EnvelopeBusinessReadyFixture();
  await openP2c5Dashboard(page, 'en', 'light', { readModelV2Envelope: envelope }, { width: 1280, height: 900 });
  await page.getByTestId('master-dashboard-v2-hub-tab-business').click();
  await page.getByTestId('master-dashboard-v2-hub-tab-overview').click();
  await expect(page.getByTestId('master-dashboard-v2-hub-panel-overview')).toBeVisible();
});