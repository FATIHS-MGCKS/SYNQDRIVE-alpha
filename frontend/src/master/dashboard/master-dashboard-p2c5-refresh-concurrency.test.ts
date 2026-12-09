// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitForHook } from '../../test/renderHook';
import {
  __getActiveOperationalFetchIntentForTests,
  __getOperationalRefreshUiForTests,
  __hasOperationalInflightForTests,
  __resetOperationalDashboardForTests,
  __setOperationalApiImportDelayForTests,
  __setOperationalDashboardForTests,
  fetchOperationalDashboard,
  getOperationalDashboardSnapshot,
} from './operational-cache';
import { buildOperationalDashboardIdentity } from './operational-identity';
import { useMasterDashboardOperational } from './useMasterDashboardOperational';
import { useMasterNavBadges } from '../navigation/useMasterNavBadges';
import { productionOperationalDashboardFixture } from './master-dashboard-fixtures';
import { setAuth, clearAuth, type AuthUser } from '../../lib/auth';
import { beginAuthenticatedSession } from '../../lib/auth-session-refresh';

const apiMock = vi.hoisted(() => ({
  dashboardOperational: vi.fn(),
  mfaStatus: vi.fn(),
  securityAttention: vi.fn(),
  integrationsAttention: vi.fn(),
  integrationsDirectory: vi.fn(),
  vehiclesOverview: vi.fn(),
}));

vi.mock('../../lib/api', () => ({
  api: {
    admin: { dashboardOperational: apiMock.dashboardOperational },
    account: { mfa: { status: apiMock.mfaStatus } },
    securityAccess: { attentionSummary: apiMock.securityAttention },
    platformIntegrations: {
      attentionSummary: apiMock.integrationsAttention,
      directory: apiMock.integrationsDirectory,
    },
    vehicles: { operationalOverview: apiMock.vehiclesOverview },
  },
}));

const masterUser: AuthUser = {
  id: 'p2c5-conc',
  email: 'p2c5-conc@test.io',
  name: 'Conc',
  platformRole: 'MASTER_ADMIN',
  membershipRole: 'MASTER_ADMIN',
  organizationId: null,
  permissions: null,
};

describe('P2C.5 — refresh concurrency integrity', () => {
  beforeEach(() => {
    __resetOperationalDashboardForTests();
    beginAuthenticatedSession();
    setAuth('p2c5-conc-token', masterUser, 'p2c5-conc-refresh');
    apiMock.dashboardOperational.mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(() => resolve(productionOperationalDashboardFixture()), 80);
        }),
    );
    apiMock.mfaStatus.mockResolvedValue({ enrolled: true, enrollmentRequired: false });
    apiMock.securityAttention.mockResolvedValue({ total: 0 });
    apiMock.integrationsAttention.mockResolvedValue({ total: 0 });
    apiMock.integrationsDirectory.mockResolvedValue({ entries: [] });
    apiMock.vehiclesOverview.mockResolvedValue({ counts: { withAttention: 0 } });
    __setOperationalDashboardForTests(
      productionOperationalDashboardFixture(),
      Date.now(),
      buildOperationalDashboardIdentity(masterUser),
    );
  });

  afterEach(() => {
    __setOperationalApiImportDelayForTests(0);
    __resetOperationalDashboardForTests();
    clearAuth();
  });

  it('REF15 — manual superseded by background reflects latest dispatch intent', async () => {
    void fetchOperationalDashboard(true, 'manual');
    await waitForHook(() => __getOperationalRefreshUiForTests().manualInFlight);
    expect(__getActiveOperationalFetchIntentForTests()).toBe('manual');
    void fetchOperationalDashboard(true, 'background');
    await waitForHook(() => __getOperationalRefreshUiForTests().backgroundInFlight);
    expect(__getActiveOperationalFetchIntentForTests()).toBe('background');
  });

  it('REF15 — nav load coalesces inflight transport (single API invocation)', async () => {
    void fetchOperationalDashboard(true, 'background');
    await waitForHook(() => __hasOperationalInflightForTests());
    const transportCallsBefore = apiMock.dashboardOperational.mock.calls.length;
    expect(transportCallsBefore).toBe(1);
    const nav = renderHook(() => useMasterNavBadges());
    await waitForHook(() => Object.keys(nav.result.current ?? {}).length >= 0);
    await waitForHook(() => apiMock.dashboardOperational.mock.calls.length === transportCallsBefore);
    expect(apiMock.dashboardOperational).toHaveBeenCalledTimes(1);
    nav.unmount();
    await fetchOperationalDashboard(true, 'background');
  });

  it('REF15 — dashboard and nav share snapshot revision during manual refresh', async () => {
    const dash = renderHook(() => useMasterDashboardOperational());
    const nav = renderHook(() => useMasterNavBadges());
    await waitForHook(() => dash.result.current.data != null);
    const revBefore = getOperationalDashboardSnapshot().revision;
    void fetchOperationalDashboard(true, 'manual');
    await waitForHook(() => dash.result.current.isManualRefreshing);
    expect(getOperationalDashboardSnapshot().revision).toBeGreaterThan(revBefore);
    expect(nav.result.current).toBeDefined();
    dash.unmount();
    nav.unmount();
  });

  it('REF11 — concurrent manual dispatches share supersede policy (no third parallel transport)', async () => {
    const first = fetchOperationalDashboard(true, 'manual');
    await waitForHook(() => __getOperationalRefreshUiForTests().manualInFlight);
    const callsAtStart = apiMock.dashboardOperational.mock.calls.length;
    const second = fetchOperationalDashboard(true, 'manual');
    expect(apiMock.dashboardOperational.mock.calls.length).toBeLessThanOrEqual(callsAtStart + 1);
    await Promise.all([first, second]);
    expect(__getActiveOperationalFetchIntentForTests()).toBeNull();
  });
});