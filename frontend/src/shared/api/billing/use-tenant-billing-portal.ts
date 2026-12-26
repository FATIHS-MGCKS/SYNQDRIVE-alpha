import { useCallback, useState } from 'react';
import { getErrorMessage } from '../../../lib/api';
import { requestTenantPaymentMethodsRefresh } from './payment-methods-refresh';
import { createTenantCustomerPortalSession } from './tenant-payment-methods.client';
import {
  buildTenantPaymentMethodPortalReturnUrl,
  markTenantBillingPortalPending,
  type TenantBillingPortalIntent,
} from './tenant-billing-portal-orchestration';

function mapPortalOpenError(message: string): string {
  const lower = message.toLowerCase();
  if (
    lower.includes('not_configured') ||
    lower.includes('not configured') ||
    lower.includes('501')
  ) {
    return 'Stripe-Zahlungen sind derzeit nicht verfügbar.';
  }
  return 'Das Zahlungsportal konnte nicht geöffnet werden.';
}

export function useTenantBillingPortal(orgId: string | undefined, enabled: boolean) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openPortal = useCallback(
    async (intent: TenantBillingPortalIntent) => {
      if (!orgId || !enabled) return;
      setLoading(true);
      setError(null);
      try {
        const returnUrl = buildTenantPaymentMethodPortalReturnUrl();
        markTenantBillingPortalPending({
          orgId,
          intent,
          startedAt: new Date().toISOString(),
        });
        const res = await createTenantCustomerPortalSession(orgId, returnUrl);
        if (res?.url) {
          window.location.assign(res.url);
          return;
        }
        setError('Das Zahlungsportal konnte nicht geöffnet werden.');
      } catch (caught) {
        setError(mapPortalOpenError(getErrorMessage(caught, '')));
      } finally {
        setLoading(false);
      }
    },
    [enabled, orgId],
  );

  const openForAddPaymentMethod = useCallback(() => openPortal('add_payment_method'), [openPortal]);
  const openCustomerPortal = useCallback(() => openPortal('manage_in_portal'), [openPortal]);

  const notifyPortalReturn = useCallback(() => {
    requestTenantPaymentMethodsRefresh({ orgId, reason: 'portal_return' });
  }, [orgId]);

  return {
    loading,
    error,
    clearError: () => setError(null),
    openForAddPaymentMethod,
    openCustomerPortal,
    notifyPortalReturn,
  };
}