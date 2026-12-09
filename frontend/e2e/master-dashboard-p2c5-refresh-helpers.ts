import { expect, type Page } from '@playwright/test';
import {
  installMasterSidebarMocks,
  openMasterSidebarView,
  seedMasterSidebarAuth,
} from './master-sidebar-v1-fixtures';
import { productionOperationalDashboardFixture } from '../src/master/dashboard/master-dashboard-fixtures';
import type { MasterDashboardOperationalDto } from '../src/master/dashboard/types';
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

export async function openP2c5Dashboard(
  page: Page,
  locale: SupportedLocale = 'en',
  theme: 'light' | 'dark' = 'light',
  routeOpts?: Parameters<typeof operationalRouteHandler>[1],
) {
  await installMasterSidebarMocks(page);
  if (routeOpts) {
    await operationalRouteHandler(page, routeOpts);
  }
  await seedMasterSidebarAuth(page, locale === 'de' ? 'de' : 'en');
  await page.addInitScript((loc) => {
    localStorage.setItem('synqdrive.locale', loc);
  }, locale);
  await openMasterSidebarView(page, 'dashboard', { width: 1440, height: 900, theme });
  await expect(page.locator('[data-testid="dashboard-manual-refresh-button"]')).toBeVisible();
}

export function operationalRouteHandler(
  page: Page,
  opts: {
    delayMs?: number;
    refreshFailsWith500?: boolean;
    body?: MasterDashboardOperationalDto;
  } = {},
) {
  let call = 0;
  const body = opts.body ?? productionOperationalDashboardFixture({ overallStatus: 'warning' });
  return page.route('**/admin/dashboard/operational', async (route) => {
    call += 1;
    const isRefresh = call > 1;
    if ((opts.delayMs ?? 0) > 0) {
      await new Promise((r) => setTimeout(r, opts.delayMs));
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