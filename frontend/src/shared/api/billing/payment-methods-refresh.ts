/** Cross-surface refresh signal after portal return (BillingTab listeners in PR-045+). */

export const TENANT_PAYMENT_METHODS_REFRESH_EVENT = 'synqdrive:tenant-payment-methods-refresh';

export interface TenantPaymentMethodsRefreshDetail {
  orgId?: string;
  reason?: 'portal_return' | 'mutation';
}

export function requestTenantPaymentMethodsRefresh(detail?: TenantPaymentMethodsRefreshDetail): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<TenantPaymentMethodsRefreshDetail>(TENANT_PAYMENT_METHODS_REFRESH_EVENT, {
      detail,
    }),
  );
}

export function attachTenantPaymentMethodsRefreshListener(
  handler: (detail: TenantPaymentMethodsRefreshDetail | undefined) => void,
): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const listener = (event: Event) => {
    const custom = event as CustomEvent<TenantPaymentMethodsRefreshDetail | undefined>;
    handler(custom.detail);
  };
  window.addEventListener(TENANT_PAYMENT_METHODS_REFRESH_EVENT, listener);
  return () => window.removeEventListener(TENANT_PAYMENT_METHODS_REFRESH_EVENT, listener);
}