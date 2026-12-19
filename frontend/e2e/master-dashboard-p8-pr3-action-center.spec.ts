import { expect, test } from '@playwright/test';
import { masterDashboardV2EnvelopeActionCenterReadyFixture } from '../src/master/dashboard-v2/action-center/master-dashboard-v2-action-center.fixture';
import { waitForMasterDashboardV2EnvelopeResponse } from './master-dashboard-p8-pr2-executive-helpers';
import { openP2c5Dashboard } from './master-dashboard-p2c5-refresh-helpers';

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-1280', 'P8-PR3 Action Center uses desktop-1280');
  test.setTimeout(120_000);
});

test('P8-PR3 — Overview hub renders action center from v2 envelope', async ({ page }) => {
  const envelope = masterDashboardV2EnvelopeActionCenterReadyFixture();
  const envelopeReady = waitForMasterDashboardV2EnvelopeResponse(page);
  await openP2c5Dashboard(page, 'en', 'light', { readModelV2Envelope: envelope }, { width: 1280, height: 900 });
  await envelopeReady;
  const panel = page.getByTestId('master-dashboard-v2-action-center');
  await expect(panel).toBeVisible();
  await expect(panel).toHaveAttribute('data-feux-screen-id', 'master.dashboard.v2.actions');
  await expect(page.getByTestId('master-dashboard-v2-action-center-metric-critical')).toContainText('1', {
    timeout: 15_000,
  });
  await expect(
    page.getByTestId('master-dashboard-v2-action-center-item-organization:attention:org_fixture_1'),
  ).toBeVisible();
});

test('P8-UX-01 — hub IA remains functional with action center mounted', async ({ page }) => {
  const envelope = masterDashboardV2EnvelopeActionCenterReadyFixture();
  const envelopeReady = waitForMasterDashboardV2EnvelopeResponse(page);
  await openP2c5Dashboard(page, 'en', 'light', { readModelV2Envelope: envelope }, { width: 1280, height: 900 });
  await envelopeReady;
  await expect(page.getByTestId('master-dashboard-v2-hub-tab-overview')).toHaveAttribute('aria-selected', 'true');
  await page.getByTestId('master-dashboard-v2-hub-tab-business').click();
  await expect(page).toHaveURL(/mdHub=business/);
  await expect(page.getByTestId('master-dashboard-v2-hub-panel-business')).toBeVisible();
});