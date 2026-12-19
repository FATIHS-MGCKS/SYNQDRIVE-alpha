import type { Page } from '@playwright/test';
import { masterDashboardV2EnvelopeActionCenterReadyFixture } from '../src/master/dashboard-v2/action-center/master-dashboard-v2-action-center.fixture';
import { masterDashboardV2EnvelopeBusinessReadyFixture } from '../src/master/dashboard-v2/business/master-dashboard-v2-business.fixture';
import { masterDashboardV2EnvelopeExecutiveReadyFixture } from '../src/master/dashboard-v2/executive/master-dashboard-v2-executive.fixture';
import { masterDashboardV2EnvelopeTechnicalReadyFixture } from '../src/master/dashboard-v2/technical/master-dashboard-v2-technical.fixture';
import { installMasterDashboardV2HistoricalRoutes } from './master-dashboard-p8-pr6-historical-helpers';
import { waitForMasterDashboardV2EnvelopeResponse } from './master-dashboard-p8-pr2-executive-helpers';
import { openP2c5Dashboard } from './master-dashboard-p2c5-refresh-helpers';

export type P8FeuxScreenId =
  | 'master.dashboard.v2.overview'
  | 'master.dashboard.v2.actions'
  | 'master.dashboard.v2.business'
  | 'master.dashboard.v2.technical';

export async function openP8FeuxScreen(
  page: Page,
  screenId: P8FeuxScreenId,
  viewport: { width: number; height: number },
) {
  const envelope =
    screenId === 'master.dashboard.v2.business'
      ? masterDashboardV2EnvelopeBusinessReadyFixture()
      : screenId === 'master.dashboard.v2.technical'
        ? masterDashboardV2EnvelopeTechnicalReadyFixture()
        : screenId === 'master.dashboard.v2.overview'
          ? masterDashboardV2EnvelopeExecutiveReadyFixture()
          : masterDashboardV2EnvelopeActionCenterReadyFixture();

  if (screenId === 'master.dashboard.v2.technical') {
    await installMasterDashboardV2HistoricalRoutes(page);
  }

  const envelopeReady = waitForMasterDashboardV2EnvelopeResponse(page);
  await openP2c5Dashboard(page, 'en', 'light', { readModelV2Envelope: envelope }, viewport);
  await envelopeReady;

  if (screenId === 'master.dashboard.v2.overview') {
    await page.getByTestId('master-dashboard-v2-executive-kpi').waitFor({ state: 'visible', timeout: 60_000 });
    return;
  }

  if (screenId === 'master.dashboard.v2.actions') {
    await page.getByTestId('master-dashboard-v2-action-center').waitFor({ state: 'visible', timeout: 60_000 });
    return;
  }

  if (screenId === 'master.dashboard.v2.business') {
    await page.getByTestId('master-dashboard-v2-hub-tab-business').click();
    await page.getByTestId('master-dashboard-v2-hub-panel-business').waitFor({ state: 'visible', timeout: 60_000 });
    return;
  }

  await page.getByTestId('master-dashboard-v2-hub-tab-technical').click();
  await page.getByTestId('master-dashboard-v2-hub-panel-technical').waitFor({ state: 'visible', timeout: 60_000 });
}

export function p8FeuxScopeSelector(screenId: P8FeuxScreenId): string {
  return `[data-feux-screen-id="${screenId}"]`;
}