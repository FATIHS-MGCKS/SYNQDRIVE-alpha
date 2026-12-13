export const MASTER_DASHBOARD_FINANCIAL_SECTION_CONTRACT_VERSION = '1.0.0' as const;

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
  commercialScope: string;
  displayState: MasterDashboardFinancialKpiDisplayState;
}

export interface MasterDashboardFinancialInvoicedRecurringKpiV1 extends MasterDashboardFinancialMoneyKpiV1 {
  /** P5-KPI-02 / P5-FIN-02 */
  invoiceCount: number | null;
}

export interface MasterDashboardFinancialSectionPayloadV1 {
  contractVersion: typeof MASTER_DASHBOARD_FINANCIAL_SECTION_CONTRACT_VERSION;
  window: { start: string; end: string };
  contractedMrr: MasterDashboardFinancialMoneyKpiV1;
  invoicedRecurring: MasterDashboardFinancialInvoicedRecurringKpiV1;
}

export type MasterDashboardFinancialSectionAvailability =
  | 'READY'
  | 'BLOCKED_EXTERNAL'
  | 'UNAVAILABLE';

export interface MasterDashboardFinancialSectionReadResult {
  availability: MasterDashboardFinancialSectionAvailability;
  payload: MasterDashboardFinancialSectionPayloadV1 | null;
}