import { billingKpiProducerBlockedExternal } from '../billing-dashboard-kpi-producer.types';
import type { BillingDashboardKpiFinancialReader } from '../billing-dashboard-kpi-financial.reader';

/** Fail-closed financial reader for consumer port characterization specs (P5-PR1 / P5-GATE-01). */
export function createBlockedBillingDashboardKpiFinancialReaderMock(): BillingDashboardKpiFinancialReader {
  const blocked = () => Promise.resolve(billingKpiProducerBlockedExternal());
  return {
    getContractedMrr: blocked,
    getInvoicedRecurring: blocked,
    getUsageEstimate: blocked,
    getCollectedCash: blocked,
    getReceivables: blocked,
    getReconciliationDriftCount: blocked,
    getCommercialClassification: blocked,
    getProductAttribution: blocked,
    getBillingIncidentProjection: blocked,
  } as unknown as BillingDashboardKpiFinancialReader;
}