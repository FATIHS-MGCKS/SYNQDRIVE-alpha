// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { waitForHook } from '../../test/renderHook';
import { LanguageProvider } from '../../i18n/LanguageContext';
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

  async function renderDashboard() {
    await act(async () => {
      root.render(
        createElement(
          LanguageProvider,
          { children: createElement(MasterDashboardView, { onViewChange: vi.fn() }) },
        ),
      );
    });
    await waitForHook(() => container.textContent?.includes('Plattform-Übersicht') ?? false);
  }

  it('renders full production-shaped operational payload without crashing', async () => {
    seedCache();
    await renderDashboard();
    expect(container.textContent).toContain('Plattform-Übersicht');
    expect(container.textContent).toContain('Aktive Vorfälle');
    expect(container.textContent).toContain('Organisationen mit Handlungsbedarf');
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
    expect(container.textContent).toMatch(/Keine aktiven Vorfälle|No active incidents/);
    expect(container.textContent).toMatch(/Billing-Daten nicht verfügbar|Billing data unavailable/);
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
    expect(container.textContent).toContain('Abrechnung');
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
    expect(container.textContent).toContain('Unbekannt');
  });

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
    await waitForHook(() => (container.textContent?.includes('Plattform-Übersicht') ?? false));
    const afterLoad = renderCount;
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(renderCount - afterLoad).toBeLessThan(5);
  });
});
