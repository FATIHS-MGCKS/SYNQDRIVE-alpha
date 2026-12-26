import { describe, expect, it, vi } from 'vitest';
import {
  buildTenantPaymentMethodPortalReturnUrl,
  consumeTenantBillingPortalReturn,
  markTenantBillingPortalPending,
  TENANT_BILLING_PORTAL_PENDING_KEY,
} from './tenant-billing-portal-orchestration';

describe('tenant billing portal orchestration', () => {
  it('builds payment-method sub-tab return URL', () => {
    const url = buildTenantPaymentMethodPortalReturnUrl(
      'https://app.synqdrive.eu',
      '/rental/settings',
    );
    expect(url).toBe(
      'https://app.synqdrive.eu/rental/settings?settingsTab=billing&billingSubTab=payment-method',
    );
  });

  it('consumes pending portal return only for matching org', () => {
    const storage = new Map<string, string>();
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => {
        storage.set(key, value);
      },
      removeItem: (key: string) => {
        storage.delete(key);
      },
      clear: () => storage.clear(),
    });

    markTenantBillingPortalPending({
      orgId: 'org-a',
      intent: 'add_payment_method',
      startedAt: '2026-01-01T00:00:00.000Z',
    });
    expect(consumeTenantBillingPortalReturn('org-b')).toBeNull();
    expect(sessionStorage.getItem(TENANT_BILLING_PORTAL_PENDING_KEY)).not.toBeNull();

    const consumed = consumeTenantBillingPortalReturn('org-a');
    expect(consumed?.intent).toBe('add_payment_method');
    expect(sessionStorage.getItem(TENANT_BILLING_PORTAL_PENDING_KEY)).toBeNull();
  });
});