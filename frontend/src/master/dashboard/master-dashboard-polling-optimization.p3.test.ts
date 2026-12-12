// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearAuth, setAuth, type AuthUser } from '../../lib/auth';
import { beginAuthenticatedSession, resetAuthRefreshCoordinatorForTests } from '../../lib/auth-session-refresh';
import {
  __resetOperationalDashboardForTests,
  __setOperationalDashboardForTests,
  fetchOperationalDashboard,
  OPERATIONAL_REFRESH_MS,
} from './operational-cache';
import { buildOperationalDashboardIdentity } from './operational-identity';
import { productionOperationalDashboardFixture } from './master-dashboard-fixtures';
import {
  MASTER_DASHBOARD_P3_POLL_ACCEPTANCE_ID,
  shouldSkipMasterDashboardBackgroundPoll,
} from '../../../../shared/master-dashboard/master-dashboard-polling-budget';
import { MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT } from '../../../../shared/master-dashboard/p2b3-deadline-budget.config';

const masterA: AuthUser = {
  id: 'admin-a',
  email: 'a@test.io',
  name: 'A',
  platformRole: 'MASTER_ADMIN',
  membershipRole: 'MASTER_ADMIN',
  organizationId: null,
  permissions: null,
};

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
    admin: {
      dashboardOperational: apiMock.dashboardOperational,
      securityAccess: { attentionSummary: apiMock.securityAttention },
      platformIntegrations: {
        attentionSummary: apiMock.integrationsAttention,
        directory: apiMock.integrationsDirectory,
      },
    },
    account: { mfa: { status: apiMock.mfaStatus } },
    vehicles: { operationalOverview: apiMock.vehiclesOverview },
  },
}));

function stubNavApi(): void {
  apiMock.mfaStatus.mockResolvedValue({ enabled: true });
  apiMock.securityAttention.mockResolvedValue({ total: 0 });
  apiMock.integrationsAttention.mockResolvedValue({ total: 0 });
  apiMock.integrationsDirectory.mockResolvedValue({ entries: [] });
  apiMock.vehiclesOverview.mockResolvedValue({ counts: { withAttention: 0 } });
}

describe('P3-PR6 — polling optimization (P3-POLL-01)', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    __resetOperationalDashboardForTests();
    resetAuthRefreshCoordinatorForTests();
    beginAuthenticatedSession();
    setAuth('token-a', masterA, 'refresh-a');
    stubNavApi();
    await import('../../lib/api');
    apiMock.dashboardOperational.mockResolvedValue(productionOperationalDashboardFixture());
  });

  afterEach(() => {
    __resetOperationalDashboardForTests();
    clearAuth();
    vi.restoreAllMocks();
  });

  it('POLL01a — operational refresh interval remains 60s (OD-P2C-04)', () => {
    expect(MASTER_DASHBOARD_P3_POLL_ACCEPTANCE_ID).toBe('P3-POLL-01');
    expect(OPERATIONAL_REFRESH_MS).toBe(MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT.OPERATIONAL_REFRESH_MS);
    expect(OPERATIONAL_REFRESH_MS).toBe(60_000);
  });

  it('POLL01b — fresh cache suppresses background network fetch', async () => {
    const freshAt = Date.now() - 5_000;
    __setOperationalDashboardForTests(
      productionOperationalDashboardFixture(),
      freshAt,
      buildOperationalDashboardIdentity(masterA),
    );
    await fetchOperationalDashboard(false, 'background');
    expect(apiMock.dashboardOperational).not.toHaveBeenCalled();
  });

  it('POLL01c — stale cache allows background network fetch', async () => {
    const staleAt = Date.now() - 61_000;
    __setOperationalDashboardForTests(
      productionOperationalDashboardFixture(),
      staleAt,
      buildOperationalDashboardIdentity(masterA),
    );
    await fetchOperationalDashboard(false, 'background');
    expect(apiMock.dashboardOperational).toHaveBeenCalledTimes(1);
  });

  it('POLL01d — manual refresh still forces network despite fresh cache', async () => {
    __setOperationalDashboardForTests(
      productionOperationalDashboardFixture(),
      Date.now(),
      buildOperationalDashboardIdentity(masterA),
    );
    await fetchOperationalDashboard(true, 'manual');
    expect(apiMock.dashboardOperational).toHaveBeenCalledTimes(1);
  });

  it('POLL01e — hidden document defers background poll', async () => {
    const staleAt = Date.now() - 61_000;
    __setOperationalDashboardForTests(
      productionOperationalDashboardFixture(),
      staleAt,
      buildOperationalDashboardIdentity(masterA),
    );
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'hidden',
    });
    await fetchOperationalDashboard(false, 'background');
    expect(apiMock.dashboardOperational).not.toHaveBeenCalled();
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible',
    });
  });

  it('POLL01f — policy helper matches operational-cache background skip', () => {
    const now = 2_000_000;
    expect(
      shouldSkipMasterDashboardBackgroundPoll({
        intent: 'background',
        cachedAtMs: now - 10_000,
        evaluationNowMs: now,
      }).skip,
    ).toBe(true);
  });
});