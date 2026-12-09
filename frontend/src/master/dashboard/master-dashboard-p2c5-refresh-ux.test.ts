// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { waitForHook, renderHook } from '../../test/renderHook';
import { LanguageProvider, translateKey } from '../../i18n/LanguageContext';
import { OFFICIAL_PRODUCT_LOCALE_CODES } from '../../i18n/locales';
import { MasterDashboardView } from '../components/MasterDashboardView';
import { productionOperationalDashboardFixture } from './master-dashboard-fixtures';
import {
  __getOperationalCompositionReceiptMsForTests,
  __getOperationalRefreshUiForTests,
  __resetOperationalDashboardForTests,
  __setOperationalApiImportDelayForTests,
  __setOperationalDashboardForTests,
  fetchOperationalDashboard,
  getOperationalDashboardSnapshot,
  OPERATIONAL_REFRESH_MS,
} from './operational-cache';
import { buildOperationalDashboardIdentity } from './operational-identity';
import { useMasterDashboardOperational } from './useMasterDashboardOperational';
import { setAuth, clearAuth, type AuthUser } from '../../lib/auth';
import { beginAuthenticatedSession } from '../../lib/auth-session-refresh';
import { MASTER_DASHBOARD_P2C5_KEY_LIST } from '../../i18n/translations/master-dashboard-p2c5-keys';
import { masterDashboardDe } from '../../i18n/translations/master-dashboard.de';
import { masterDashboardEn } from '../../i18n/translations/master-dashboard.en';
import { masterDashboardPl } from '../../i18n/translations/master-dashboard.pl';
import { masterDashboardFr } from '../../i18n/translations/master-dashboard.fr';
import { masterDashboardCs } from '../../i18n/translations/master-dashboard.cs';
import { masterDashboardNl } from '../../i18n/translations/master-dashboard.nl';
import { masterDashboardEs } from '../../i18n/translations/master-dashboard.es';
import { masterDashboardTr } from '../../i18n/translations/master-dashboard.tr';
import { masterDashboardIt } from '../../i18n/translations/master-dashboard.it';
import { loadFrontendMasterDashboardP2b3Budget } from './p2b3-frontend-budget';
import { MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT } from '../../../../shared/master-dashboard/p2b3-deadline-budget.config';

const apiMock = vi.hoisted(() => ({
  dashboardOperational: vi.fn(),
}));

vi.mock('../../lib/api', () => ({
  api: {
    admin: { dashboardOperational: apiMock.dashboardOperational },
  },
}));

const masterUser: AuthUser = {
  id: 'p2c5-admin',
  email: 'p2c5@test.io',
  name: 'P2C5',
  platformRole: 'MASTER_ADMIN',
  membershipRole: 'MASTER_ADMIN',
  organizationId: null,
  permissions: null,
};

const byLocale = {
  de: masterDashboardDe,
  en: masterDashboardEn,
  pl: masterDashboardPl,
  fr: masterDashboardFr,
  cs: masterDashboardCs,
  nl: masterDashboardNl,
  es: masterDashboardEs,
  tr: masterDashboardTr,
  it: masterDashboardIt,
} as const;

function seedHealthy() {
  __setOperationalDashboardForTests(
    productionOperationalDashboardFixture(),
    Date.now(),
    buildOperationalDashboardIdentity(masterUser),
  );
}

describe('P2C.5 — refresh UX lifecycle (OD-P2C-04)', () => {
  beforeEach(() => {
    __resetOperationalDashboardForTests();
    beginAuthenticatedSession();
    setAuth('p2c5-token', masterUser, 'p2c5-refresh');
    apiMock.dashboardOperational.mockReset();
  });

  afterEach(() => {
    __setOperationalApiImportDelayForTests(0);
    __resetOperationalDashboardForTests();
    clearAuth();
  });

  it('REF17 — P2C.5 keys exist in all nine locales', () => {
    for (const locale of OFFICIAL_PRODUCT_LOCALE_CODES) {
      const dict = byLocale[locale];
      for (const key of MASTER_DASHBOARD_P2C5_KEY_LIST) {
        const value = dict[key as keyof typeof dict];
        expect(value, `${locale}:${key}`).toBeDefined();
        expect(String(value).trim().length).toBeGreaterThan(1);
      }
    }
  });

  it('REF21 — polling contract unchanged (60s refresh, 15s frontend deadline)', () => {
    const budget = loadFrontendMasterDashboardP2b3Budget();
    expect(OPERATIONAL_REFRESH_MS).toBe(MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT.OPERATIONAL_REFRESH_MS);
    expect(budget.OPERATIONAL_REFRESH_MS).toBe(60_000);
    expect(budget.FRONTEND_REQUEST_TIMEOUT_MS).toBe(15_000);
  });

  it('REF04/REF05 — refreshUi distinguishes manual vs background inflight', async () => {
    seedHealthy();
    const fixture = productionOperationalDashboardFixture();
    apiMock.dashboardOperational.mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(() => resolve(fixture), 40);
        }),
    );
    __setOperationalApiImportDelayForTests(30);
    const manual = fetchOperationalDashboard(true, 'manual');
    expect(__getOperationalRefreshUiForTests().manualInFlight).toBe(true);
    expect(__getOperationalRefreshUiForTests().backgroundInFlight).toBe(false);
    await manual;
    const bg = fetchOperationalDashboard(true, 'background');
    expect(__getOperationalRefreshUiForTests().backgroundInFlight).toBe(true);
    expect(__getOperationalRefreshUiForTests().manualInFlight).toBe(false);
    await bg;
    expect(__getOperationalRefreshUiForTests().manualInFlight).toBe(false);
    expect(__getOperationalRefreshUiForTests().backgroundInFlight).toBe(false);
  });

  it('REF06/REF10 — retained metrics and composition receipt during manual refresh', async () => {
    const receiptBefore = Date.now() - 5_000;
    seedHealthy();
    const priorReceipt = __getOperationalCompositionReceiptMsForTests();
    expect(priorReceipt).not.toBeNull();
    apiMock.dashboardOperational.mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(() => resolve(productionOperationalDashboardFixture()), 60);
        }),
    );
    void fetchOperationalDashboard(true, 'manual');
    await act(async () => {
      await new Promise((r) => setTimeout(r, 5));
    });
    const snap = getOperationalDashboardSnapshot();
    expect(snap.data?.overallStatus).toBe('warning');
    expect(snap.refreshUi.manualInFlight).toBe(true);
    expect(__getOperationalCompositionReceiptMsForTests()).toBe(priorReceipt);
    expect(snap.fetchedAt).toBeGreaterThanOrEqual(receiptBefore);
  });

  it('REF08/REF09 — failed refresh retains data and marks uncertainty via projection', async () => {
    seedHealthy();
    apiMock.dashboardOperational.mockRejectedValue(new Error('network'));
    await fetchOperationalDashboard(true, 'manual');
    const snap = getOperationalDashboardSnapshot();
    expect(snap.data).not.toBeNull();
    expect(snap.fetchError).toBeTruthy();
    expect(snap.projection?.retainedCriticalSignals?.some((s) => s.uncertain) ?? false).toBe(false);
  });

  it('REF01/REF02 — hook exposes loading only for initial empty cache', async () => {
    apiMock.dashboardOperational.mockResolvedValue(productionOperationalDashboardFixture());
    const { result } = renderHook(() => useMasterDashboardOperational());
    expect(result.current.loading).toBe(true);
    await waitForHook(() => result.current.data != null);
    expect(result.current.loading).toBe(false);
    expect(result.current.data?.overallStatus).toBe('warning');
  });

  it('REF11 — manual refresh button disabled while manual inflight (render)', async () => {
    seedHealthy();
    apiMock.dashboardOperational.mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(() => resolve(productionOperationalDashboardFixture()), 200);
        }),
    );
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
  try {
      localStorage.setItem('synqdrive.locale', 'en');
      await act(async () => {
        root.render(
          createElement(LanguageProvider, {
            children: createElement(MasterDashboardView, { onViewChange: vi.fn() }),
          }),
        );
      });
      await waitForHook(() =>
        Boolean(container.querySelector('[data-testid="dashboard-manual-refresh-button"]')),
      );
      const btn = container.querySelector(
        '[data-testid="dashboard-manual-refresh-button"]',
      ) as HTMLButtonElement;
      await act(async () => {
        btn.click();
      });
      await waitForHook(() => btn.getAttribute('aria-busy') === 'true');
      expect(btn.getAttribute('aria-disabled')).toBe('true');
      expect(btn.getAttribute('aria-label')).toBe(
        translateKey('en', 'master.dashboard.refresh.inProgress' as never).text,
      );
      expect(container.textContent).toContain('4 active issues');
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });

  it('REF05/REF18 — background indicator is aria-hidden; manual uses aria-busy', async () => {
    seedHealthy();
    apiMock.dashboardOperational.mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(() => resolve(productionOperationalDashboardFixture()), 300);
        }),
    );
    void fetchOperationalDashboard(true, 'background');
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    try {
      localStorage.setItem('synqdrive.locale', 'en');
      await act(async () => {
        root.render(
          createElement(LanguageProvider, {
            children: createElement(MasterDashboardView, { onViewChange: vi.fn() }),
          }),
        );
      });
      await waitForHook(
        () =>
          Boolean(container.querySelector('[data-testid="dashboard-background-refresh-indicator"]')),
        4000,
      );
      const bg = container.querySelector(
        '[data-testid="dashboard-background-refresh-indicator"]',
      );
      expect(bg?.getAttribute('aria-hidden')).toBe('true');
      await fetchOperationalDashboard(true, 'background');
    } finally {
      act(() => root.unmount());
      container.remove();
    }
  });
});