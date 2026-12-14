/** BillingDashboardKpiPort v1 — aligns with billing-dashboard-kpi-port.v1.md */

export const BILLING_DASHBOARD_KPI_PORT_CONTRACT_VERSION = '1.0.0-candidate' as const;

export type BillingDashboardKpiErrorCode =
  | 'BLOCKED_EXTERNAL'
  | 'PRODUCER_UNAVAILABLE'
  | 'INVALID_WINDOW'
  | 'NOT_FOUND';

export type BillingDashboardKpiError = {
  readonly code: BillingDashboardKpiErrorCode;
  readonly message: string;
};

export type BillingDashboardKpiResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: BillingDashboardKpiError };

export type BillingDashboardKpiWindow = {
  readonly start: Date;
  readonly end: Date;
};

export type BillingDashboardMoneyKpi = {
  readonly minorUnits: number;
  readonly currency: string;
  readonly stripeEnvironment: string;
  readonly commercialScope: string;
};

export type BillingDashboardInvoicedRecurringKpi = BillingDashboardMoneyKpi & {
  readonly invoiceCount: number;
};

export type BillingDashboardUsageEstimateKpi = {
  readonly minorUnits: number;
  readonly currency: string;
  readonly confidence: 'HIGH' | 'MEDIUM' | 'LOW' | 'UNKNOWN';
};

export type BillingDashboardCollectedCashKpi = {
  readonly minorUnits: number;
  readonly currency: string;
};

export type BillingDashboardReceivablesKpi = {
  readonly minorUnits: number;
  readonly currency: string;
};

export type BillingDashboardReconciliationDriftKpi = {
  readonly driftCount: number;
};

/** P5-KPI-06 — per-org commercial vs internal vs test (KPI dictionary). */
export type BillingDashboardCommercialClassification =
  | 'COMMERCIAL'
  | 'INTERNAL'
  | 'TEST'
  | 'UNKNOWN';

/** Inputs for `buildDashboardIncidents` commercial branch (P6-PR2). */
export type BillingDashboardBillingIncidentProjection = {
  readonly failedPayments?: number | null;
  readonly reconciliationDrifts?: number | null;
  readonly pastDueSubscriptions: number;
  readonly stripeSyncErrors: number;
  readonly missingPaymentMethods: number;
};

export type BillingDashboardProductAttributionRow = {
  readonly productCode: string;
  readonly minorUnits: number;
  readonly currency: string;
};

export function billingKpiBlockedExternal(message = 'Billing KPI producer not certified'): BillingDashboardKpiResult<never> {
  return {
    ok: false,
    error: { code: 'BLOCKED_EXTERNAL', message },
  };
}