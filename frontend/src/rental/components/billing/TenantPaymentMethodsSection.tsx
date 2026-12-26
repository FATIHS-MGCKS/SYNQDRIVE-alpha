import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '../../../components/ui/button';
import { api, getErrorMessage } from '../../../lib/api';
import { useRentalOrg } from '../../RentalContext';
import type { TenantPaymentMethodDto } from '../../types/billing.types';
import type { BillingStripeUiState } from './billing-stripe-ui';
import {
  formatPaymentMethodDisplay,
  paymentMethodBillingStateLabel,
  paymentMethodBillingStateTone,
  paymentMethodNeedsAttention,
} from './tenant-payment-methods.utils';
import {
  stripeStateHint,
  stripeStateLabel,
  stripeStateTone,
} from './billing-stripe-ui';
import { Icon } from '../ui/Icon';

/** SUB-P2-PR-043: refresh bus for BillingTab listeners (SUB-P2-PR-045+). */
export const TENANT_PAYMENT_METHODS_REFRESH_EVENT = 'synqdrive:tenant-payment-methods-refresh';

export function requestTenantPaymentMethodsRefresh(detail?: {
  orgId?: string;
  reason?: 'portal_return' | 'mutation';
}): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(TENANT_PAYMENT_METHODS_REFRESH_EVENT, {
      detail,
    }),
  );
}

const TENANT_BILLING_PORTAL_PENDING_KEY = 'synqdrive:tenant-billing-portal-pending';

type TenantBillingPortalIntent = 'add_payment_method' | 'manage_in_portal';

interface TenantBillingPortalPendingState {
  orgId: string;
  intent: TenantBillingPortalIntent;
  startedAt: string;
}

function buildTenantPaymentMethodPortalReturnUrl(origin?: string, pathname?: string): string {
  const safeOrigin =
    origin ?? (typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
  const safePath =
    pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/rental/settings');
  const params = new URLSearchParams();
  params.set('settingsTab', 'billing');
  params.set('billingSubTab', 'payment-method');
  return `${safeOrigin}${safePath}?${params.toString()}`;
}

function markTenantBillingPortalPending(state: TenantBillingPortalPendingState): void {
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

/** Customer Portal only — no SetupIntent (STI / CAT-03). */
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
        const res = (await api.billing.orgStripeCustomerPortal(orgId, returnUrl)) as {
          url?: string;
        };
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

interface TenantPaymentMethodsSectionProps {
  paymentMethods: TenantPaymentMethodDto[];
  stripeState: BillingStripeUiState;
  canUseStripePayments: boolean;
  canWrite: boolean;
  loadingId: string | null;
  actionError: string | null;
  portalLoading: boolean;
  portalError: string | null;
  onOpenPortal: () => void;
  onSetDefault: (paymentMethodId: string) => void;
  onDetach: (paymentMethodId: string) => void;
}

export function TenantPaymentMethodsSection({
  paymentMethods,
  stripeState,
  canUseStripePayments,
  canWrite,
  loadingId,
  actionError,
  portalLoading,
  portalError,
  onOpenPortal,
  onSetDefault,
  onDetach,
}: TenantPaymentMethodsSectionProps) {
  const { orgId } = useRentalOrg();
  const {
    loading: orchestratedPortalLoading,
    error: orchestratedPortalError,
    openForAddPaymentMethod,
    openCustomerPortal,
    notifyPortalReturn,
  } = useTenantBillingPortal(orgId, canUseStripePayments && canWrite);
  const [portalReturnNotice, setPortalReturnNotice] = useState<string | null>(null);

  useEffect(() => {
    const pending = consumeTenantBillingPortalReturn(orgId);
    if (!pending) return;
    notifyPortalReturn();
    if (pending.intent === 'add_payment_method') {
      setPortalReturnNotice(
        'Sie sind aus dem Zahlungsportal zurückgekehrt. Nutzen Sie „Aktualisieren“, um neue Zahlungsmethoden zu laden.',
      );
      return;
    }
    setPortalReturnNotice(
      'Sie sind aus dem Kundenportal zurückgekehrt. Nutzen Sie „Aktualisieren“, um Änderungen zu laden.',
    );
  }, [notifyPortalReturn, orgId]);

  const defaultMethod = paymentMethods.find((method) => method.isDefault) ?? null;

  const integratedManagementActive = paymentMethods.length > 0;

  const portalBusy = portalLoading || orchestratedPortalLoading;
  const portalFailure = portalError ?? orchestratedPortalError;

  const handleAddPaymentMethod = useMemo(() => {
    if (orgId && canUseStripePayments && canWrite) {
      return () => void openForAddPaymentMethod();
    }
    return onOpenPortal;
  }, [canUseStripePayments, canWrite, onOpenPortal, openForAddPaymentMethod, orgId]);

  const handleManageInPortal = useMemo(() => {
    if (orgId && canUseStripePayments && canWrite) {
      return () => void openCustomerPortal();
    }
    return onOpenPortal;
  }, [canUseStripePayments, canWrite, onOpenPortal, openCustomerPortal, orgId]);

  return (
    <div className="space-y-4" data-testid="tenant-payment-methods-section">
      <div className="surface-premium p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-foreground">
              Zahlungsmethoden
            </h3>
            <p className="text-[12px] mt-0.5 text-muted-foreground">
              Verwalten Sie Karte oder SEPA-Lastschrift für Ihr SynqDrive-Abo.
            </p>
          </div>
          {defaultMethod ? (
            <span className="shrink-0 px-2 py-1 rounded-lg text-[10px] font-semibold sq-tone-brand">
              Standard hinterlegt
            </span>
          ) : null}
        </div>

        {portalReturnNotice ? (
          <div
            className="rounded-xl border border-border/60 bg-muted/20 px-3.5 py-3 mb-4 text-[12px] text-foreground"
            role="status"
            data-testid="tenant-payment-methods-portal-return-notice"
          >
            {portalReturnNotice}
          </div>
        ) : null}

        {stripeState === 'not_configured' ? (
          <div
            className={`rounded-xl border border-border/60 px-3.5 py-3 mb-4 text-[12px] ${stripeStateTone(stripeState)}`}
          >
            <p className="font-semibold">{stripeStateLabel(stripeState)}</p>
            <p className="mt-1 text-muted-foreground">{stripeStateHint(stripeState)}</p>
          </div>
        ) : null}

        {paymentMethods.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/70 bg-muted/20 p-5 text-center">
            <div className="sq-tone-neutral w-10 h-10 rounded-xl mx-auto mb-3 flex items-center justify-center">
              <Icon name="credit-card" className="w-5 h-5" />
            </div>
            <p className="text-[13px] font-semibold">Keine Zahlungsmethode hinterlegt</p>
            <p className="text-[12px] mt-1 text-muted-foreground max-w-sm mx-auto">
              Hinterlegen Sie eine Zahlungsmethode im sicheren Kundenbereich.
            </p>
            {canWrite && canUseStripePayments ? (
              <Button
                type="button"
                variant="default"
                size="sm"
                className="mt-4"
                disabled={portalBusy}
                onClick={handleAddPaymentMethod}
              >
                {portalBusy ? 'Wird geöffnet…' : 'Zahlungsmethode hinzufügen'}
              </Button>
            ) : null}
          </div>
        ) : (
          <div className="space-y-3">
            {paymentMethods.map((method) => {
              const display = formatPaymentMethodDisplay(method);
              const needsAttention = paymentMethodNeedsAttention(method);
              return (
                <div
                  key={method.id}
                  className="rounded-xl border border-border/70 bg-muted/15 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  data-testid={`tenant-payment-method-${method.type.toLowerCase()}`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[14px] font-semibold truncate">{display.title}</p>
                      {method.isDefault ? (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold sq-tone-brand">
                          Standard
                        </span>
                      ) : null}
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${paymentMethodBillingStateTone(method.billingState)}`}
                      >
                        {paymentMethodBillingStateLabel(method.billingState)}
                      </span>
                    </div>
                    <p className="text-[12px] text-muted-foreground mt-1">{display.subtitle}</p>
                    {display.detail ? (
                      <p className="text-[11px] text-muted-foreground mt-0.5">{display.detail}</p>
                    ) : null}
                    {needsAttention ? (
                      <p className="text-[11px] sq-tone-warning mt-2">
                        Diese Zahlungsmethode erfordert eine Aktualisierung.
                      </p>
                    ) : null}
                  </div>

                  {canWrite && canUseStripePayments ? (
                    <div className="flex flex-wrap gap-2 shrink-0">
                      {!method.isDefault ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={loadingId === method.id}
                          onClick={() => onSetDefault(method.id)}
                        >
                          Als Standard setzen
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={loadingId === method.id || (method.isDefault && paymentMethods.length === 1)}
                        onClick={() => onDetach(method.id)}
                      >
                        Entfernen
                      </Button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}

        {canWrite && canUseStripePayments && integratedManagementActive ? (
          <div className="mt-4 space-y-3">
            <p className="text-[11px] text-muted-foreground">
              Standard und Entfernen direkt hier. Neue Karte oder SEPA über das sichere Portal — oder
              alle Abo-Zahlungsdetails im Kundenportal verwalten.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={portalBusy}
                onClick={handleAddPaymentMethod}
              >
                {portalBusy ? 'Wird geöffnet…' : 'Zahlungsmethode hinzufügen'}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={portalBusy}
                onClick={handleManageInPortal}
              >
                {portalBusy ? 'Wird geöffnet…' : 'Kundenportal öffnen'}
              </Button>
            </div>
          </div>
        ) : null}

        {actionError ? (
          <p className="mt-3 text-[12px] text-destructive" role="alert">
            {actionError}
          </p>
        ) : null}
        {portalFailure ? (
          <p className="mt-3 text-[12px] text-destructive" role="alert">
            {portalFailure}
          </p>
        ) : null}
      </div>
    </div>
  );
}