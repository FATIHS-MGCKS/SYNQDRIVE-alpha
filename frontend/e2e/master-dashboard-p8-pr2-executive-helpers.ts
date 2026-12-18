import type { Page } from '@playwright/test';
import { masterDashboardV2EnvelopeExecutiveReadyFixture } from '../src/master/dashboard-v2/executive/master-dashboard-v2-executive.fixture';
import type { MasterDashboardV2ReadModelEnvelope } from '../src/master/dashboard-v2/executive/master-dashboard-v2-executive.types';

const ENVELOPE_PATH = /\/api\/v1\/admin\/dashboard\/read-model\/v2\/envelope/;

export function installMasterDashboardV2EnvelopeRoute(
  page: Page,
  envelope: MasterDashboardV2ReadModelEnvelope = masterDashboardV2EnvelopeExecutiveReadyFixture(),
) {
  return page.route(ENVELOPE_PATH, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(envelope),
    });
  });
}

export function waitForMasterDashboardV2EnvelopeResponse(page: Page) {
  return page.waitForResponse(
    (res) => ENVELOPE_PATH.test(res.url()) && res.ok(),
    { timeout: 60_000 },
  );
}