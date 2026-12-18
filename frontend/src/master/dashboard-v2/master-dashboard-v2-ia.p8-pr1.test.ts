/**
 * P8-IA-01 / P8-PERM-01 — Master Dashboard V2 hub IA + permission-aware nav.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as auth from '../../lib/auth';
import { MASTER_DASHBOARD_V2_HUBS } from './master-dashboard-v2-ia.config';
import {
  getVisibleMasterDashboardV2HubIds,
  normalizeMasterDashboardV2HubForViewer,
} from './master-dashboard-v2-ia-permissions';
import { readMasterDashboardV2Hub, resolveMasterDashboardV2Hub } from './master-dashboard-v2-url';

vi.mock('../../lib/auth', () => ({
  isMasterAdmin: vi.fn(() => true),
  hasMasterBillingAccess: vi.fn(() => false),
  getStoredUser: vi.fn(() => null),
}));

describe('master-dashboard-v2-ia P8-PR1 (P8-IA-01)', () => {
  afterEach(() => {
    vi.mocked(auth.isMasterAdmin).mockReturnValue(true);
    vi.mocked(auth.hasMasterBillingAccess).mockReturnValue(false);
  });

  it('defines three hubs with Overview as default resolution', () => {
    expect(MASTER_DASHBOARD_V2_HUBS.map((h) => h.id)).toEqual(['overview', 'business', 'technical']);
    expect(resolveMasterDashboardV2Hub('?view=dashboard')).toBe('overview');
    expect(readMasterDashboardV2Hub('?view=dashboard')).toBeNull();
  });

  it('reads mdHub query param and normalizes unknown values via visible hubs', () => {
    expect(readMasterDashboardV2Hub('?view=dashboard&mdHub=business')).toBe('business');
    expect(resolveMasterDashboardV2Hub('?view=dashboard&mdHub=not-a-hub')).toBe('overview');
  });
});

describe('master-dashboard-v2-ia P8-PR1 (P8-PERM-01)', () => {
  afterEach(() => {
    vi.mocked(auth.isMasterAdmin).mockReturnValue(true);
    vi.mocked(auth.hasMasterBillingAccess).mockReturnValue(false);
  });

  it('shows all hubs for MASTER_ADMIN', () => {
    vi.mocked(auth.isMasterAdmin).mockReturnValue(true);
    expect(getVisibleMasterDashboardV2HubIds()).toEqual(['overview', 'business', 'technical']);
  });

  it('hides technical hub for billing-only users', () => {
    vi.mocked(auth.isMasterAdmin).mockReturnValue(false);
    vi.mocked(auth.hasMasterBillingAccess).mockReturnValue(true);
    expect(getVisibleMasterDashboardV2HubIds()).toEqual(['overview', 'business']);
    expect(
      normalizeMasterDashboardV2HubForViewer('technical', ['overview', 'business']),
    ).toBe('overview');
    expect(resolveMasterDashboardV2Hub('?view=dashboard&mdHub=technical')).toBe('overview');
  });
});