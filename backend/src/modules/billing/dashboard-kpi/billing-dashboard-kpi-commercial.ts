/** P5-KPI-06 / OD7 — commercial vs sandbox org classification for dashboard KPI producer. */

export const BILLING_DASHBOARD_PLATFORM_AGGREGATE_ORG_ID = '__SYNQDRIVE_PLATFORM_AGGREGATE__' as const;

export type BillingDashboardProducerCommercialClassification =
  | 'COMMERCIAL'
  | 'INTERNAL'
  | 'TEST'
  | 'UNKNOWN';

/** Known Stripe sandbox replay org — excluded from commercial monetary aggregates. */
export const BILLING_DASHBOARD_SANDBOX_ORG_ID = 'org-sandbox-billing-e2e';

export function classifyBillingDashboardOrganizationCommercial(
  organizationId: string,
): BillingDashboardProducerCommercialClassification {
  const id = organizationId.trim();
  if (!id) {
    return 'UNKNOWN';
  }
  if (id === BILLING_DASHBOARD_PLATFORM_AGGREGATE_ORG_ID) {
    return 'COMMERCIAL';
  }
  if (id === BILLING_DASHBOARD_SANDBOX_ORG_ID || /sandbox/i.test(id)) {
    return 'TEST';
  }
  if (id.startsWith('org-internal-') || id.startsWith('internal-')) {
    return 'INTERNAL';
  }
  return 'COMMERCIAL';
}

export function isCommercialBillingDashboardOrganization(organizationId: string): boolean {
  return classifyBillingDashboardOrganizationCommercial(organizationId) === 'COMMERCIAL';
}