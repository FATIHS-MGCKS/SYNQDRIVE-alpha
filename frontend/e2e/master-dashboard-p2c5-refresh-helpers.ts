import { expect, type Page } from '@playwright/test';
import {
  installMasterSidebarMocks,
  openMasterSidebarView,
  seedMasterSidebarAuth,
} from './master-sidebar-v1-fixtures';
import { productionOperationalDashboardFixture } from '../src/master/dashboard/master-dashboard-fixtures';
import type { MasterDashboardOperationalDto } from '../src/master/dashboard/types';
import type { MasterDashboardV2ReadModelEnvelope } from '../src/master/dashboard-v2/executive/master-dashboard-v2-executive.types';
import { installMasterDashboardV2EnvelopeRoute } from './master-dashboard-p8-pr2-executive-helpers';
import { OFFICIAL_PRODUCT_LOCALE_CODES, type SupportedLocale } from '../src/i18n/locales';
import { translateKey } from '../src/i18n/LanguageContext';

export const P2C5_REFRESH_IN_PROGRESS: Record<SupportedLocale, string> = Object.fromEntries(
  OFFICIAL_PRODUCT_LOCALE_CODES.map((locale) => [
    locale,
    translateKey(locale, 'master.dashboard.refresh.inProgress' as never).text,
  ]),
) as Record<SupportedLocale, string>;

export const P2C5_REFRESH_LABEL: Record<SupportedLocale, string> = Object.fromEntries(
  OFFICIAL_PRODUCT_LOCALE_CODES.map((locale) => [
    locale,
    translateKey(locale, 'master.dashboard.refresh' as never).text,
  ]),
) as Record<SupportedLocale, string>;

export type P2c5OperationalRouteOpts = {
  delayMs?: number;
  /** Applied only when call > 1; falls back to `delayMs`. */
  backgroundDelayMs?: number;
  refreshFailsWith500?: boolean;
  initialFailsWith500?: boolean;
  body?: MasterDashboardOperationalDto;
  /** Mutated with monotonically increasing fulfilled operational route hits. */
  requestCounter?: { hits: number };
  /** Registered after sidebar catch-all mocks so v2 envelope is not shadowed. */
  readModelV2Envelope?: MasterDashboardV2ReadModelEnvelope;
};

export async function openP2c5Dashboard(
  page: Page,
  locale: SupportedLocale = 'en',
  theme: 'light' | 'dark' = 'light',
  routeOpts?: P2c5OperationalRouteOpts,
  viewport: { width: number; height: number } = { width: 1440, height: 900 },
  opts?: { requireRefreshButton?: boolean },
) {
  await installMasterSidebarMocks(page);
  if (routeOpts) {
    await operationalRouteHandler(page, routeOpts);
    if (routeOpts.readModelV2Envelope) {
      await installMasterDashboardV2EnvelopeRoute(page, routeOpts.readModelV2Envelope);
    }
  }
  await seedMasterSidebarAuth(page, locale === 'de' ? 'de' : 'en');
  await page.addInitScript((loc) => {
    localStorage.setItem('synqdrive.locale', loc);
  }, locale);
  await openMasterSidebarView(page, 'dashboard', { width: viewport.width, height: viewport.height, theme });
  if (opts?.requireRefreshButton !== false) {
    await expect(page.locator('[data-testid="dashboard-manual-refresh-button"]')).toBeVisible();
  }
}

export function operationalRouteHandler(page: Page, opts: P2c5OperationalRouteOpts = {}) {
  let call = 0;
  const body = opts.body ?? productionOperationalDashboardFixture({ overallStatus: 'warning' });
  return page.route('**/admin/dashboard/operational', async (route) => {
    call += 1;
    if (opts.requestCounter) {
      opts.requestCounter.hits = call;
    }
    const isRefresh = call > 1;
    const delay =
      isRefresh && opts.backgroundDelayMs != null
        ? opts.backgroundDelayMs
        : (opts.delayMs ?? 0);
    if (delay > 0) {
      await new Promise((r) => setTimeout(r, delay));
    }
    if (call === 1 && opts.initialFailsWith500) {
      await route.fulfill({ status: 500, contentType: 'application/json', body: '{}' });
      return;
    }
    if (isRefresh && opts.refreshFailsWith500) {
      await route.fulfill({ status: 500, contentType: 'application/json', body: '{}' });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(body),
    });
  });
}

export async function readRefreshButtonBox(page: Page) {
  const btn = page.locator('[data-testid="dashboard-manual-refresh-button"]');
  return btn.boundingBox();
}