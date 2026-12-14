import type {
  BillingDashboardBillingIncidentProjection,
  BillingDashboardCollectedCashKpi,
  BillingDashboardCommercialClassification,
  BillingDashboardInvoicedRecurringKpi,
  BillingDashboardKpiResult,
  BillingDashboardKpiWindow,
  BillingDashboardMoneyKpi,
  BillingDashboardProductAttributionRow,
  BillingDashboardReceivablesKpi,
  BillingDashboardReconciliationDriftKpi,
  BillingDashboardUsageEstimateKpi,
} from './billing-dashboard-kpi.types';

export const BILLING_DASHBOARD_KPI_PORT = Symbol('BILLING_DASHBOARD_KPI_PORT');

/** Consumer port — producer implements in Billing module (P5+). */
export interface BillingDashboardKpiPort {
  getContractedMrr(window: BillingDashboardKpiWindow): Promise<BillingDashboardKpiResult<BillingDashboardMoneyKpi>>;
  getInvoicedRecurring(
    window: BillingDashboardKpiWindow,
  ): Promise<BillingDashboardKpiResult<BillingDashboardInvoicedRecurringKpi>>;
  getUsageEstimate(window: BillingDashboardKpiWindow): Promise<BillingDashboardKpiResult<BillingDashboardUsageEstimateKpi>>;
  getCollectedCash(window: BillingDashboardKpiWindow): Promise<BillingDashboardKpiResult<BillingDashboardCollectedCashKpi>>;
  getReceivables(asOf: Date): Promise<BillingDashboardKpiResult<BillingDashboardReceivablesKpi>>;
  getReconciliationDriftCount(
    asOf: Date,
  ): Promise<BillingDashboardKpiResult<BillingDashboardReconciliationDriftKpi>>;
  getCommercialClassification(orgId: string): Promise<BillingDashboardKpiResult<BillingDashboardCommercialClassification>>;
  getProductAttribution(
    window: BillingDashboardKpiWindow,
  ): Promise<BillingDashboardKpiResult<readonly BillingDashboardProductAttributionRow[]>>;
  getBillingIncidentProjection(): Promise<
    BillingDashboardKpiResult<BillingDashboardBillingIncidentProjection>
  >;
}