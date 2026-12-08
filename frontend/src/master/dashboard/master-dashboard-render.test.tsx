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
import { formatDashboardPercentWholeUnits } from './master-dashboard-format';
import {
  __resetOperationalDashboardForTests,
  __setOperationalDashboardForTests,
} from './operational-cache';
import { setAuth, clearAuth, type AuthUser } from '../../lib/auth';
import { beginAuthenticatedSession } from '../../lib/auth-session-refresh';
import { buildOperationalDashboardIdentity } from './operational-identity';

vi.mock('../../lib/api', () => ({
  api: {
    admin: {
      dashboardOperational: vi.fn(),
    },
  },
}));

const masterUser: AuthUser = {
  id: 'render-admin',
  email: 'render@test.io',
  name: 'Render Admin',
  platformRole: 'MASTER_ADMIN',
  membershipRole: 'MASTER_ADMIN',
  organizationId: null,
  organizationName: null,
  permissions: null,
};

function seedCache(data = productionOperationalDashboardFixture()) {
  __setOperationalDashboardForTests(data, Date.now(), buildOperationalDashboardIdentity(masterUser));
}

describe('MasterDashboardView render regression', () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    __resetOperationalDashboardForTests();
    beginAuthenticatedSession();
    setAuth('render-token', masterUser, 'render-refresh');
    vi.mocked(api.admin.dashboardOperational).mockResolvedValue(productionOperationalDashboardFixture());
    localStorage.setItem('synqdrive.locale', 'de');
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

  async function renderDashboard(locale: SupportedLocale = 'de') {
    localStorage.setItem('synqdrive.locale', locale);
    await act(async () => {
      root.render(
        createElement(
          LanguageProvider,
          { children: createElement(MasterDashboardView, { onViewChange: vi.fn() }) },
        ),
      );
    });
    const title = translateKey(locale, 'master.dashboard.page.title').text;
    await waitForHook(() => container.textContent?.includes(title) ?? false);
  }

  it.each(OFFICIAL_PRODUCT_LOCALE_CODES)(
    'LOC11 — renders localized page title without crash (%s)',
    async (locale) => {
      seedCache();
      await renderDashboard(locale);
      expect(container.textContent).toContain(
        translateKey(locale, 'master.dashboard.page.title').text,
      );
    },
  );

  it('renders full production-shaped operational payload without crashing', async () => {
    seedCache();
    await renderDashboard();
    expect(container.textContent).toContain(translateKey('de', 'master.dashboard.page.title').text);
    expect(container.textContent).toContain(
      translateKey('de', 'master.dashboard.incidents.sectionTitle').text,
    );
    expect(container.textContent).toContain(
      translateKey('de', 'master.dashboard.orgsAttention.title').text,
    );
  });

  it('renders with optional modules null and empty arrays', async () => {
    seedCache(
      productionOperationalDashboardFixture({
        incidents: [],
        incidentSummary: { count: 0, highestSeverity: null, affectedOrganizationCount: 0 },
        organizationsAttention: [],
        billing: null,
        connectivity: null,
        platformHealth: null,
        support: null,
        activity: [],
        businessContext: null,
        overallStatus: 'healthy',
        moduleErrors: { billing: 'timeout', platformHealth: 'unavailable' },
      }),
    );
    await renderDashboard();
    expect(container.textContent).toContain('Keine aktiven Vorfälle');
    expect(container.textContent).toContain(
      translateKey('de', 'master.dashboard.billing.unavailable').text,
    );
  });

  it('renders with missing optional billing fields', async () => {
    const billing = productionOperationalDashboardFixture().billing!;
    seedCache(
      productionOperationalDashboardFixture({
        billing: {
          ...billing,
          failedPayments: undefined,
          reconciliationDrifts: undefined,
          failedEmailDeliveries: undefined,
        },
      }),
    );
    await renderDashboard();
    expect(container.textContent).toContain(
      translateKey('de', 'master.dashboard.domain.billing').text,
    );
  });

  it('renders with unknown overall status and no incidents', async () => {
    seedCache(
      productionOperationalDashboardFixture({
        overallStatus: 'unknown',
        incidents: [],
        incidentSummary: { count: 0, highestSeverity: null, affectedOrganizationCount: 0 },
      }),
    );
    await renderDashboard();
    expect(container.textContent).toContain(
      translateKey('de', 'master.dashboard.overall.unknown').text,
    );
  });

  it.each(OFFICIAL_PRODUCT_LOCALE_CODES)(
    'SEC13 renders the localized module error presentation in %s',
    async (locale) => {
      seedCache(
        productionOperationalDashboardFixture({
          platformHealth: null,
          moduleErrors: { platformHealth: 'timeout' },
          moduleErrorDetails: {
            platformHealth: {
              code: 'dependency_timeout',
              dependency: 'platformHealth',
              correlationId: '0123456789abcdef',
            },
          },
        }),
      );
      await renderDashboard(locale);
      const reason = translateKey(
        locale,
        'master.dashboard.error.module.dependency_timeout',
      ).text;
      const expected = translateKey(
        locale,
        'master.dashboard.platformStatus.partialUnavailable',
        { reason },
      ).text;
      expect(container.textContent).toContain(expected);
      expect(container.textContent).not.toContain(
        'master.dashboard.error.module.dependency_timeout',
      );
    },
  );

  it('STS10 — domain status controls expose localized aria labels (de)', async () => {
    seedCache();
    await renderDashboard('de');
    const runtimeBtn = Array.from(container.querySelectorAll('button[role="listitem"]')).find((b) =>
      b.textContent?.includes('Laufzeit') || b.textContent?.includes('Runtime'),
    );
    expect(runtimeBtn?.getAttribute('aria-label')).toMatch(/Status:/i);
    expect(runtimeBtn?.getAttribute('aria-label')).not.toMatch(/\bok\b/i);
  });

  it.each(['fr', 'tr'] as const)(
    'FMT11/FMT13 — runtime locale switch renders Intl percent in dashboard copy (%s)',
    async (locale) => {
      seedCache();
      const rate = productionOperationalDashboardFixture().connectivity!.platform.pollErrorRatePercent ?? 4;
      await renderDashboard(locale);
      const formatted = formatDashboardPercentWholeUnits(rate, locale, '—');
      expect(container.textContent).toContain(formatted);
    },
  );

  it('does not infinite re-render when subscribed via useSyncExternalStore', async () => {
    let renderCount = 0;
    function Probe() {
      renderCount += 1;
      return createElement(LanguageProvider, {
        children: createElement(MasterDashboardView, { onViewChange: vi.fn() }),
      });
    }
    seedCache();
    await act(async () => {
      root.render(createElement(Probe));
    });
    const pageTitleDe = translateKey('de', 'master.dashboard.page.title').text;
    await waitForHook(() => (container.textContent?.includes(pageTitleDe) ?? false));
    const afterLoad = renderCount;
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(renderCount - afterLoad).toBeLessThan(5);
  });
});
