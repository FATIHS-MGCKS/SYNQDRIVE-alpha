export const TENANT_BILLING_PORTAL_PENDING_KEY = 'synqdrive:tenant-billing-portal-pending';

export type TenantBillingPortalIntent = 'add_payment_method' | 'manage_in_portal';

export interface TenantBillingPortalPendingState {
  orgId: string;
  intent: TenantBillingPortalIntent;
  startedAt: string;
}

const SETTINGS_TAB_PARAM = 'settingsTab';
const BILLING_SETTINGS_TAB = 'billing';
const PAYMENT_METHOD_SUB_TAB_PARAM = 'billingSubTab';
const PAYMENT_METHOD_SUB_TAB = 'payment-method';

/**
 * Builds an allowlist-friendly return URL anchored on the payment-method sub-tab.
 */
export function buildTenantPaymentMethodPortalReturnUrl(origin?: string, pathname?: string): string {
  const safeOrigin =
    origin ?? (typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
  const safePath =
    pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/rental/settings');
  const params = new URLSearchParams();
  params.set(SETTINGS_TAB_PARAM, BILLING_SETTINGS_TAB);
  params.set(PAYMENT_METHOD_SUB_TAB_PARAM, PAYMENT_METHOD_SUB_TAB);
  return `${safeOrigin}${safePath}?${params.toString()}`;
}

export function markTenantBillingPortalPending(state: TenantBillingPortalPendingState): void {
  if (typeof sessionStorage === 'undefined') return;
  sessionStorage.setItem(TENANT_BILLING_PORTAL_PENDING_KEY, JSON.stringify(state));
}

export function consumeTenantBillingPortalReturn(
  orgId: string | undefined,
): TenantBillingPortalPendingState | null {
  if (!orgId || typeof sessionStorage === 'undefined') return null;
  const raw = sessionStorage.getItem(TENANT_BILLING_PORTAL_PENDING_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as TenantBillingPortalPendingState;
    if (parsed.orgId !== orgId) return null;
    sessionStorage.removeItem(TENANT_BILLING_PORTAL_PENDING_KEY);
    return parsed;
  } catch {
    sessionStorage.removeItem(TENANT_BILLING_PORTAL_PENDING_KEY);
    return null;
  }
}