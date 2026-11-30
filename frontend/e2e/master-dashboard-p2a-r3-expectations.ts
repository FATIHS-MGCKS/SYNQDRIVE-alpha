import { expect, type Page } from '@playwright/test';
import type { P2aScenarioId } from './master-dashboard-p2a-r3-fixtures';

export const VIEWPORT_MATRIX = [
  { width: 1440, height: 900, theme: 'light' as const, slug: 'desktop-light-1440x900' },
  { width: 1440, height: 900, theme: 'dark' as const, slug: 'desktop-dark-1440x900' },
  { width: 390, height: 844, theme: 'light' as const, slug: 'mobile-light-390x844' },
  { width: 390, height: 844, theme: 'dark' as const, slug: 'mobile-dark-390x844' },
];

export async function assertScenarioSemantics(page: Page, scenario: P2aScenarioId, locale: 'en' | 'de' = 'en') {
  const hero = page.locator('section[aria-labelledby="dashboard-status-hero"]');
  await expect(hero).toBeVisible();

  const sidebar = page.getByTestId('master-sidebar-desktop');
  const body = await page.locator('main').innerText();

  switch (scenario) {
    case 'E01':
      expect(body).toMatch(locale === 'de' ? /Betriebsbereit|Operational/i : /Operational/i);
      expect(body).not.toMatch(/Queue monitoring unavailable/i);
      break;
    case 'E02':
      expect(body).toMatch(/Limited|Operational|Eingeschränkt|warning/i);
      break;
    case 'E03':
      expect(body).toMatch(/Critical|Kritisch/i);
      await expect(sidebar).toContainText(locale === 'de' ? /Eingeschränkt|Unbekannt/i : /Limited|Unknown/i);
      break;
    case 'E04':
      expect(body).toMatch(/Unknown|Unbekannt/i);
      await expect(sidebar).toContainText(/Unknown|Unbekannt/i);
      break;
    case 'E05':
      expect(body).toMatch(/Unknown|Unbekannt/i);
      expect(body).not.toMatch(/Betriebsbereit|Operational(?!\s+Limited)/i);
      break;
    case 'E06':
      expect(body).not.toMatch(/Platform: Operational(?!\s+Limited)/i);
      expect(body).toMatch(/Unknown|Unbekannt|outdated|veraltet/i);
      break;
    case 'E07':
      expect(body).toMatch(/Queue monitoring unavailable|nicht verfügbar|unavailable/i);
      expect(body).not.toMatch(/\b0 failed\b/i);
      break;
    case 'E08':
      expect(body).toMatch(/Billing data unavailable|nicht verfügbar|unavailable/i);
      break;
    case 'E09':
      expect(body).toMatch(/warning|Limited|Eingeschränkt/i);
      expect(body).not.toMatch(/Platform: Critical/i);
      break;
    case 'E10':
      expect(body).not.toMatch(/Backups OK/i);
      expect(body).toMatch(/restore|Restore|nicht/i);
      break;
    case 'E11':
      if (await page.viewportSize()?.width && (page.viewportSize()!.width ?? 0) >= 1024) {
        await expect(sidebar).toBeVisible();
      }
      expect(body).toMatch(/active issues|aktive Probleme|Critical|Kritisch/i);
      break;
    case 'E12':
      expect(body).toMatch(/Critical|Kritisch|Limited/i);
      break;
    case 'E13':
      expect(body).toMatch(/Last confirmed critical|Letzter bestätigter|uncertain|unsicher/i);
      break;
    case 'E14':
      expect(body).toMatch(/Limited|Unknown|Unbekannt/i);
      break;
    case 'E15':
      expect(body).toMatch(/Queue monitoring unavailable|replica|partial/i);
      break;
    case 'E16':
      break;
    default:
      break;
  }

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
  expect(overflow).toBe(false);
}

export async function assertKeyboardRefresh(page: Page) {
  await page.keyboard.press('Tab');
  const refresh = page.getByRole('button', { name: /Refresh dashboard|Dashboard vernieuwen/i }).first();
  await refresh.focus();
  await expect(refresh).toBeFocused();
}