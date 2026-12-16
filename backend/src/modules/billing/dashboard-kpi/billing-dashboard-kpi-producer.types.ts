/** Billing KPI producer result shapes — align with BillingDashboardKpiPort v1 (consumer contract). */

export type BillingKpiProducerErrorCode = 'BLOCKED_EXTERNAL' | 'PRODUCER_UNAVAILABLE' | 'INVALID_WINDOW' | 'NOT_FOUND';

export type BillingKpiProducerError = {
  readonly code: BillingKpiProducerErrorCode;
  readonly message: string;
};

export type BillingKpiProducerResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: BillingKpiProducerError };

export type BillingKpiProducerWindow = {
  readonly start: Date;
  readonly end: Date;
};

export function billingKpiProducerBlockedExternal(
  message = 'Billing KPI producer not certified',
): BillingKpiProducerResult<never> {
  return {
    ok: false,
    error: { code: 'BLOCKED_EXTERNAL', message },
  };
}

export function billingKpiProducerInvalidWindow(message: string): BillingKpiProducerResult<never> {
  return {
    ok: false,
    error: { code: 'INVALID_WINDOW', message },
  };
}

export function billingKpiProducerOk<T>(value: T): BillingKpiProducerResult<T> {
  return { ok: true, value };
}