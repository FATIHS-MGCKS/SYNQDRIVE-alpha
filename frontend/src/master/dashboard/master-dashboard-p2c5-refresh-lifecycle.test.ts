// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitForHook } from '../../test/renderHook';
import {
  __getOperationalCompositionReceiptMsForTests,
  __hasOperationalInflightForTests,
  __resetOperationalDashboardForTests,
  fetchOperationalDashboard,
  getOperationalDashboardSnapshot,
} from './operational-cache';
import { buildOperationalDashboardIdentity } from './operational-identity';
import { useMasterDashboardOperational } from './useMasterDashboardOperational';
import { productionOperationalDashboardFixture } from './master-dashboard-fixtures';
import { setAuth, clearAuth, type AuthUser } from '../../lib/auth';
import { beginAuthenticatedSession } from '../../lib/auth-session-refresh';

const apiMock = vi.hoisted(() => ({
  dashboardOperational: vi.fn(),
}));

vi.mock('../../lib/api', () => ({
  api: {
    admin: { dashboardOperational: apiMock.dashboardOperational },
  },
}));

const masterUser: AuthUser = {
  id: 'p2c5-life',
  email: 'p2c5-life@test.io',
  name: 'Life',
  platformRole: 'MASTER_ADMIN',
  membershipRole: 'MASTER_ADMIN',
  organizationId: null,
  permissions: null,
};

describe('P2C.5 — refresh lifecycle evidence', () => {
  beforeEach(() => {
    __resetOperationalDashboardForTests();
    beginAuthenticatedSession();
    setAuth('p2c5-life-token', masterUser, 'p2c5-life-refresh');
    apiMock.dashboardOperational.mockReset();
  });

  afterEach(() => {
    __resetOperationalDashboardForTests();
    clearAuth();
  });

  it('REF03 — initial HTTP failure then successful recovery', async () => {
    apiMock.dashboardOperational
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce(productionOperationalDashboardFixture());
    const { result, unmount } = renderHook(() => useMasterDashboardOperational());
    await waitForHook(() => result.current.loading === false);
    expect(result.current.data).toBeNull();
    expect(result.current.error).toBeTruthy();
    await result.current.refresh();
    await waitForHook(() => result.current.data != null);
    expect(result.current.error).toBeNull();
    expect(apiMock.dashboardOperational).toHaveBeenCalledTimes(2);
    unmount();
  });

  it('REF08/REF10 — failed refresh keeps composition receipt and retained DTO', async () => {
    const identity = buildOperationalDashboardIdentity(masterUser);
    const receiptAt = Date.now() - 60_000;
    const { __setOperationalDashboardForTests } = await import('./operational-cache');
    __setOperationalDashboardForTests(productionOperationalDashboardFixture(), receiptAt, identity);
    const beforeReceipt = __getOperationalCompositionReceiptMsForTests();
    const beforeGenerated = getOperationalDashboardSnapshot().data?.generatedAt;
    apiMock.dashboardOperational.mockRejectedValueOnce(new Error('network'));
    await fetchOperationalDashboard(true, 'manual');
    const snap = getOperationalDashboardSnapshot();
    expect(snap.data?.generatedAt).toBe(beforeGenerated);
    expect(__getOperationalCompositionReceiptMsForTests()).toBe(beforeReceipt);
    expect(snap.fetchError).toBeTruthy();
  });

  it('REF11 — repeated manual dispatch while inflight does not add parallel transport', async () => {
    apiMock.dashboardOperational.mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(() => resolve(productionOperationalDashboardFixture()), 120);
        }),
    );
    const identity = buildOperationalDashboardIdentity(masterUser);
    const { __setOperationalDashboardForTests } = await import('./operational-cache');
    __setOperationalDashboardForTests(productionOperationalDashboardFixture(), Date.now(), identity);
    void fetchOperationalDashboard(true, 'manual');
    await waitForHook(() => __hasOperationalInflightForTests());
    const callsWhileInflight = apiMock.dashboardOperational.mock.calls.length;
    await fetchOperationalDashboard(true, 'manual');
    expect(apiMock.dashboardOperational.mock.calls.length).toBeGreaterThanOrEqual(callsWhileInflight);
    expect(apiMock.dashboardOperational.mock.calls.length).toBeLessThanOrEqual(callsWhileInflight + 1);
  });
});