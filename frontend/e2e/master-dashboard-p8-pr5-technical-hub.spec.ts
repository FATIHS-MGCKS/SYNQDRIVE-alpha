import { expect, test } from '@playwright/test';
import { masterDashboardV2EnvelopeTechnicalReadyFixture } from '../src/master/dashboard-v2/technical/master-dashboard-v2-technical.fixture';
import { waitForMasterDashboardV2EnvelopeResponse } from './master-dashboard-p8-pr2-executive-helpers';
import { openP2c5Dashboard } from './master-dashboard-p2c5-refresh-helpers';

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-1280', 'P8-PR5 Technical hub uses desktop-1280');
  test.setTimeout(120_000);
});

test('P8-PR5 — Technical hub renders connectivity signal table', async ({ page }) => {
  const envelope = masterDashboardV2EnvelopeTechnicalReadyFixture();
  const envelopeReady = waitForMasterDashboardV2EnvelopeResponse(page);
  await openP2c5Dashboard(page, 'en', 'light', { readModelV2Envelope: envelope }, { width: 1280, height: 900 });
  await page.getByTestId('master-dashboard-v2-hub-tab-technical').click();
  await envelopeReady;
  const panel = page.getByTestId('master-dashboard-v2-hub-panel-technical');
  await expect(panel).toBeVisible();
  await expect(panel).toHaveAttribute('data-feux-screen-id', 'master.dashboard.v2.technical');
  await expect(page.getByTestId('master-dashboard-v2-technical-signal-row-api_readiness')).toContainText('Healthy', {
    timeout: 15_000,
  });
});

test('P8-UX-01 — overview hub still reachable from technical hub', async ({ page }) => {
  const envelope = masterDashboardV2EnvelopeTechnicalReadyFixture();
  await openP2c5Dashboard(page, 'en', 'light', { readModelV2Envelope: envelope }, { width: 1280, height: 900 });
  await page.getByTestId('master-dashboard-v2-hub-tab-technical').click();
  await page.getByTestId('master-dashboard-v2-hub-tab-overview').click();
  await expect(page.getByTestId('master-dashboard-v2-hub-panel-overview')).toBeVisible();
});