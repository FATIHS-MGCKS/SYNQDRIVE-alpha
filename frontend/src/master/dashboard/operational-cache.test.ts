// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setAuth, clearAuth, type AuthUser } from '../../lib/auth';
import { beginAuthenticatedSession } from '../../lib/auth-session-refresh';
import { buildOperationalDashboardIdentity } from './operational-identity';
import {
  __resetOperationalDashboardForTests,
  __setOperationalDashboardForTests,
  getOperationalDashboardSnapshot,
} from './operational-cache';
import { productionOperationalDashboardFixture } from './master-dashboard-fixtures';

const masterUser: AuthUser = {
  id: 'admin-1',
  email: 'admin@test.io',
  name: 'Admin',
  platformRole: 'MASTER_ADMIN',
  membershipRole: 'MASTER_ADMIN',
  organizationId: null,
  permissions: null,
};

describe('operational-cache snapshot stability', () => {
  beforeEach(() => {
    beginAuthenticatedSession();
    setAuth('token-master', masterUser, 'refresh');
  });

  afterEach(() => {
    __resetOperationalDashboardForTests();
    clearAuth();
  });

  it('returns the same snapshot reference until the store updates', () => {
    const first = getOperationalDashboardSnapshot();
    const second = getOperationalDashboardSnapshot();
    expect(first).toBe(second);
  });

  it('updates snapshot reference only when data is committed', () => {
    const empty = getOperationalDashboardSnapshot();
    __setOperationalDashboardForTests(
      productionOperationalDashboardFixture(),
      Date.now(),
      buildOperationalDashboardIdentity(masterUser),
    );
    const loaded = getOperationalDashboardSnapshot();
    expect(loaded).not.toBe(empty);
    expect(loaded.data?.overallStatus).toBe('warning');
    expect(loaded.revision).toBeGreaterThan(empty.revision);
  });
});
