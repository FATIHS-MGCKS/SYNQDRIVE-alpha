import type { MasterDashboardFinancialCommercialScope } from './master-dashboard-financial-currency.util';

export const MASTER_DASHBOARD_FINANCIAL_SECTION_CONTRACT_VERSION = '1.3.0' as const;

/** Billing port sentinel for platform-aggregate KPI reads (P5-FIN-06). */
export const MASTER_DASHBOARD_PLATFORM_BILLING_CONTEXT_ORG_ID = '__SYNQDRIVE_PLATFORM_AGGREGATE__' as const;

export type MasterDashboardFinancialKpiDisplayState =
  | 'READY'
  | 'HIDDEN_UNSUPPORTED_CURRENCY'
  | 'BLOCKED_EXTERNAL'
  | 'UNAVAILABLE';

export interface MasterDashboardFinancialMoneyKpiV1 {
  /** P5-KPI-01 / P5-FIN-01 — contracted MRR; never mixes LIVE/TEST (stripeEnvironment per row). */
  minorUnits: number | null;
  currency: string | null;
  stripeEnvironment: 'LIVE' | 'TEST' | 'UNKNOWN';
  commercialScope: MasterDashboardFinancialCommercialScope;
  displayState: MasterDashboardFinancialKpiDisplayState;
}

export interface MasterDashboardFinancialCommercialClassificationKpiV1 {
  /** P5-KPI-06 / P5-FIN-06 — platform billing context via `getCommercialClassification`. */
  classification: MasterDashboardFinancialCommercialScope;
  displayState: MasterDashboardFinancialKpiDisplayState;
}

export interface MasterDashboardFinancialInvoicedRecurringKpiV1 extends MasterDashboardFinancialMoneyKpiV1 {
  /** P5-KPI-02 / P5-FIN-02 */
  invoiceCount: number | null;
}

export interface MasterDashboardFinancialSimpleMoneyKpiV1 {
  /** P5-KPI-04 / P5-FIN-04 and P5-KPI-05 / P5-FIN-05 — no Stripe mode on port value. */
  minorUnits: number | null;
  currency: string | null;
  displayState: MasterDashboardFinancialKpiDisplayState;
}

export interface MasterDashboardFinancialUsageEstimateKpiV1 {
  /** P5-KPI-03 / P5-FIN-03 */
  minorUnits: number | null;
  currency: string | null;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW' | 'UNKNOWN' | null;
  displayState: MasterDashboardFinancialKpiDisplayState;
}

export interface MasterDashboardFinancialReconciliationDriftKpiV1 {
  /** P5-KPI-08 */
  driftCount: number | null;
  displayState: MasterDashboardFinancialKpiDisplayState;
}

export interface MasterDashboardFinancialProductAttributionRowV1 {
  /** P5-KPI-07 — revenue allocated by product catalog code (commercial scope per billing producer). */
  productCode: string;
  minorUnits: number;
  currency: string;
}

export interface MasterDashboardFinancialProductAttributionKpiV1 {
  /** P5-KPI-07 / P5-PRD-01 — `getProductAttribution(window)`; does not gate section availability. */
  rows: readonly MasterDashboardFinancialProductAttributionRowV1[] | null;
  displayState: MasterDashboardFinancialKpiDisplayState;
}

export interface MasterDashboardFinancialSectionPayloadV1 {
  contractVersion: typeof MASTER_DASHBOARD_FINANCIAL_SECTION_CONTRACT_VERSION;
  window: { start: string; end: string };
  asOf: string;
  contractedMrr: MasterDashboardFinancialMoneyKpiV1;
  invoicedRecurring: MasterDashboardFinancialInvoicedRecurringKpiV1;
  usageEstimate: MasterDashboardFinancialUsageEstimateKpiV1;
  collectedCash: MasterDashboardFinancialSimpleMoneyKpiV1;
  receivables: MasterDashboardFinancialSimpleMoneyKpiV1;
  reconciliationDrift: MasterDashboardFinancialReconciliationDriftKpiV1;
  commercialClassification: MasterDashboardFinancialCommercialClassificationKpiV1;
  productAttribution: MasterDashboardFinancialProductAttributionKpiV1;
}

export type MasterDashboardFinancialSectionAvailability =
  | 'READY'
  | 'BLOCKED_EXTERNAL'
  | 'UNAVAILABLE';

export interface MasterDashboardFinancialSectionReadResult {
  availability: MasterDashboardFinancialSectionAvailability;
  payload: MasterDashboardFinancialSectionPayloadV1 | null;
}