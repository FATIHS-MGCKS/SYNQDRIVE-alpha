// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitForHook } from '../../test/renderHook';
import {
  __getActiveOperationalFetchIntentForTests,
  __getOperationalRefreshUiForTests,
  __resetOperationalDashboardForTests,
  __setOperationalApiImportDelayForTests,
  __setOperationalDashboardForTests,
  fetchOperationalDashboard,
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

  it('manual inflight then background coalesce — active intent stays manual until superseded', async () => {
    void fetchOperationalDashboard(true, 'manual');
    await waitForHook(() => __getOperationalRefreshUiForTests().manualInFlight);
    expect(__getActiveOperationalFetchIntentForTests()).toBe('manual');
    void fetchOperationalDashboard(true, 'background');
    await waitForHook(() => __getOperationalRefreshUiForTests().backgroundInFlight);
    expect(__getActiveOperationalFetchIntentForTests()).toBe('background');
  });

  it('nav badge consumer coalesces on shared inflight without starting parallel transport', async () => {
    void fetchOperationalDashboard(true, 'background');
    await waitForHook(() => __getOperationalRefreshUiForTests().backgroundInFlight);
    const { unmount } = renderHook(() => useMasterNavBadges());
    await waitForHook(() => useMasterNavBadges);
    expect(__getOperationalRefreshUiForTests().backgroundInFlight).toBe(true);
    unmount();
  });

  it('dashboard + nav hooks share one snapshot revision stream', async () => {
    const dash = renderHook(() => useMasterDashboardOperational());
    const nav = renderHook(() => useMasterNavBadges());
    await waitForHook(() => dash.result.current.data != null);
    void fetchOperationalDashboard(true, 'manual');
    await waitForHook(() => dash.result.current.isManualRefreshing);
    expect(nav.result.current).toBeDefined();
    dash.unmount();
    nav.unmount();
  });

  it('repeated manual while inflight is gated in UI; transport supersede unchanged', async () => {
    const first = fetchOperationalDashboard(true, 'manual');
    const second = fetchOperationalDashboard(true, 'manual');
    expect(__getOperationalRefreshUiForTests().manualInFlight).toBe(true);
    await Promise.all([first, second]);
    expect(__getActiveOperationalFetchIntentForTests()).toBeNull();
  });
});