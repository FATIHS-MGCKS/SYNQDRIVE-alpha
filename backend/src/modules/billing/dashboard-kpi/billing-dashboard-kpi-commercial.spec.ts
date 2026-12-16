import {
  BILLING_DASHBOARD_PLATFORM_AGGREGATE_ORG_ID,
  BILLING_DASHBOARD_SANDBOX_ORG_ID,
  classifyBillingDashboardOrganizationCommercial,
  isCommercialBillingDashboardOrganization,
} from './billing-dashboard-kpi-commercial';

describe('billing-dashboard-kpi-commercial', () => {
  it('classifies platform aggregate as COMMERCIAL', () => {
    expect(classifyBillingDashboardOrganizationCommercial(BILLING_DASHBOARD_PLATFORM_AGGREGATE_ORG_ID)).toBe(
      'COMMERCIAL',
    );
  });

  it('classifies sandbox replay org as TEST', () => {
    expect(classifyBillingDashboardOrganizationCommercial(BILLING_DASHBOARD_SANDBOX_ORG_ID)).toBe('TEST');
    expect(isCommercialBillingDashboardOrganization(BILLING_DASHBOARD_SANDBOX_ORG_ID)).toBe(false);
  });

  it('defaults rental tenants to COMMERCIAL', () => {
    expect(classifyBillingDashboardOrganizationCommercial('550e8400-e29b-41d4-a716-446655440000')).toBe(
      'COMMERCIAL',
    );
  });
});