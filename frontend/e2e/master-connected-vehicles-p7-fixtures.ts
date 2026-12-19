import { type Page, type Route } from '@playwright/test';
import {
  installMasterSidebarMocks,
  seedMasterSidebarAuth,
} from './master-sidebar-v1-fixtures';

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
}

const overviewFixture = {
  generatedAt: new Date().toISOString(),
  platformDimoDegraded: false,
  platformDimoMessage: null,
  counts: {
    registered: 2,
    registeredOffboarded: 0,
    registeredArchived: 0,
    registeredAll: 2,
    unregistered: 0,
    withAttention: 0,
    dimoLinked: 1,
  },
  freshness: { fresh: 1, stale: 0, offline: 0, unknown: 1 },
  attentionQueue: [],
};

export async function installConnectedVehiclesP7Mocks(page: Page) {
  await installMasterSidebarMocks(page);
  await page.route('**/api/**', async (route) => {
    const url = route.request().url();
    if (url.includes('/admin/vehicles/operational/overview')) {
      return json(route, overviewFixture);
    }
    if (url.includes('/admin/high-mobility/stream/consumer-status')) {
      return json(route, {
        connected: false,
        environment: 'sandbox',
        message: 'fixture',
      });
    }
    if (url.includes('/admin/high-mobility/vehicles')) {
      return json(route, { data: [], meta: { total: 0, page: 1, limit: 25, totalPages: 0 } });
    }
    return route.fallback();
  });
}

export async function openConnectedVehiclesHub(
  page: Page,
  search = '?view=vehicles&cvSection=overview',
) {
  await seedMasterSidebarAuth(page, 'en');
  await installConnectedVehiclesP7Mocks(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const mfaStatus = page.waitForResponse(
    (res) => res.url().includes('/account/mfa/status') && res.ok(),
    { timeout: 60_000 },
  );
  await page.goto(`/master${search}`, { waitUntil: 'domcontentloaded' });
  await mfaStatus;
}