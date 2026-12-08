// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { waitForHook } from '../../test/renderHook';
import { LanguageProvider, translateKey } from '../../i18n/LanguageContext';
import {
  OFFICIAL_PRODUCT_LOCALE_CODES,
  type SupportedLocale,
} from '../../i18n/locales';
import { MasterDashboardView } from '../components/MasterDashboardView';
import { api } from '../../lib/api';
import { productionOperationalDashboardFixture } from './master-dashboard-fixtures';
import {
  __resetOperationalDashboardForTests,
  __setOperationalDashboardForTests,
} from './operational-cache';
import { setAuth, clearAuth, type AuthUser } from '../../lib/auth';
import { beginAuthenticatedSession } from '../../lib/auth-session-refresh';
import { buildOperationalDashboardIdentity } from './operational-identity';
import { dashboardDomainKey } from './dashboard.utils';
import { translateDashboardDomainLevel } from './master-dashboard-status-presentation';

vi.mock('../../lib/api', () => ({
  api: {
    admin: {
      dashboardOperational: vi.fn(),
    },
  },
}));

const masterUser: AuthUser = {
  id: 'p2c3-a11y-admin',
  email: 'p2c3@test.io',
  name: 'P2C3 Admin',
  platformRole: 'MASTER_ADMIN',
  membershipRole: 'MASTER_ADMIN',
  organizationId: null,
  organizationName: null,
  permissions: null,
};

function seedCache(overrides: Parameters<typeof productionOperationalDashboardFixture>[0] = {}) {
  __setOperationalDashboardForTests(
    productionOperationalDashboardFixture(overrides),
    Date.now(),
    buildOperationalDashboardIdentity(masterUser),
  );
}

function t(locale: SupportedLocale, key: string, vars?: Record<string, string | number>) {
  return translateKey(locale, key as never, vars).text;
}

describe('P2C.3 — rendered status labels and accessibility', () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    __resetOperationalDashboardForTests();
    beginAuthenticatedSession();
    setAuth('p2c3-token', masterUser, 'p2c3-refresh');
    vi.mocked(api.admin.dashboardOperational).mockResolvedValue(productionOperationalDashboardFixture());
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    __resetOperationalDashboardForTests();
    clearAuth();
  });

  async function renderDashboard(locale: SupportedLocale) {
    localStorage.setItem('synqdrive.locale', locale);
    await act(async () => {
      root.render(
        createElement(LanguageProvider, {
          children: createElement(MasterDashboardView, { onViewChange: vi.fn() }),
        }),
      );
    });
    const title = t(locale, 'master.dashboard.page.title');
    await waitForHook(() => container.textContent?.includes(title) ?? false);
  }

  it.each(OFFICIAL_PRODUCT_LOCALE_CODES)(
    'STS12/STS03 — domain pills show visible localized status text (%s)',
    async (locale) => {
      seedCache({
        domainStatus: {
          runtime: 'ok',
          worker: 'critical',
          dimo: 'warning',
          billing: 'unknown',
          backup: 'unknown',
          support: 'ok',
        },
      });
      await renderDashboard(locale);
      const workerLabel = t(locale, dashboardDomainKey('worker'));
      const workerLevel = translateKey(
        locale,
        'master.dashboard.domainLevel.critical' as never,
      ).text;
      const workerBtn = Array.from(container.querySelectorAll('button[role="listitem"]')).find((b) =>
        b.textContent?.includes(workerLabel),
      );
      expect(workerBtn).toBeTruthy();
      expect(workerBtn?.textContent).toContain(workerLevel);
      expect(workerBtn?.textContent).not.toMatch(/^●/);
      const dimoLevel = translateKey(locale, 'master.dashboard.domainLevel.warning' as never).text;
      expect(container.textContent).toContain(dimoLevel);
    },
  );

  it.each(OFFICIAL_PRODUCT_LOCALE_CODES)(
    'STS10/STS11 — domain controls expose localized accessible names (%s)',
    async (locale) => {
      seedCache();
      await renderDashboard(locale);
      const runtimeLabel = t(locale, dashboardDomainKey('runtime'));
      const runtimeLevel = translateDashboardDomainLevel(
        'ok',
        (key, vars) => t(locale, key, vars),
      );
      const runtimeBtn = Array.from(container.querySelectorAll('button[role="listitem"]')).find((b) =>
        b.textContent?.includes(runtimeLabel),
      );
      const aria = runtimeBtn?.getAttribute('aria-label') ?? '';
      expect(aria).toContain(runtimeLabel);
      expect(aria).toContain(runtimeLevel);
      expect(aria.toLowerCase()).not.toContain('ok');
    },
  );

  it.each(OFFICIAL_PRODUCT_LOCALE_CODES)(
    'STS11 — platform group expanded/collapsed aria semantics (%s)',
    async (locale) => {
      seedCache();
      await renderDashboard(locale);
      const coreLabel = t(locale, 'master.dashboard.group.core');
      const coreBtn = Array.from(container.querySelectorAll('button[aria-expanded]')).find((b) =>
        b.textContent?.includes(coreLabel),
      );
      expect(coreBtn).toBeTruthy();
      expect(coreBtn?.getAttribute('aria-expanded')).toBe('false');
      const collapsedWord = t(locale, 'master.dashboard.a11y.collapsed');
      expect(coreBtn?.getAttribute('aria-label')).toContain(collapsedWord);
      await act(async () => {
        coreBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      });
      expect(coreBtn?.getAttribute('aria-expanded')).toBe('true');
      const expandedWord = t(locale, 'master.dashboard.a11y.expanded');
      expect(coreBtn?.getAttribute('aria-label')).toContain(expandedWord);
      const failedLabel = t(locale, 'master.dashboard.check.status.failed');
      expect(container.textContent).toContain(failedLabel);
    },
  );

  it.each(OFFICIAL_PRODUCT_LOCALE_CODES)(
    'STS11 — keyboard focus reaches domain status control (%s)',
    async (locale) => {
      seedCache();
      await renderDashboard(locale);
      const billingLabel = t(locale, dashboardDomainKey('billing'));
      const billingBtn = Array.from(container.querySelectorAll('button[role="listitem"]')).find((b) =>
        b.textContent?.includes(billingLabel),
      ) as HTMLButtonElement | undefined;
      expect(billingBtn).toBeTruthy();
      billingBtn?.focus();
      expect(document.activeElement).toBe(billingBtn);
    },
  );

  it.each(OFFICIAL_PRODUCT_LOCALE_CODES)(
    'STS04/STS05 — unknown API statuses render localized fallback in UI (%s)',
    async (locale) => {
      seedCache({
        connectivity: {
          ...productionOperationalDashboardFixture().connectivity!,
          platform: {
            ...productionOperationalDashboardFixture().connectivity!.platform,
            tokenHealthStatus: 'ALIEN_TOKEN_STATE',
          },
        },
        platformHealth: {
          ...productionOperationalDashboardFixture().platformHealth!,
          readiness: {
            status: 'degraded',
            checks: {
              postgres: { status: 'ok' },
              mystery_dep: { status: 'ALIEN_CHECK' },
            },
          },
        },
      });
      await renderDashboard(locale);
      const unsupported = t(locale, 'master.dashboard.status.unsupported');
      expect(container.textContent).toContain(unsupported);
      expect(container.textContent).not.toContain('ALIEN_TOKEN_STATE');
      expect(container.textContent).not.toContain('ALIEN_CHECK');
    },
  );
});