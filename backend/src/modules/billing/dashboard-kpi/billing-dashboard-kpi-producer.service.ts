import { Injectable } from '@nestjs/common';
import { billingKpiProducerBlockedExternal, type BillingKpiProducerWindow } from './billing-dashboard-kpi-producer.types';
import { BillingDashboardKpiFinancialReader } from './billing-dashboard-kpi-financial.reader';

/**
 * BillingDashboardKpiPort v1 producer — BILLING-KPI-PR2 implements P5-KPI-01…06 + incident projection.
 * PR3 implements P5-KPI-07 product attribution; PR4 retains reconciliation drift stub until that phase merges.
 */
@Injectable()
export class BillingDashboardKpiProducerService {
  constructor(private readonly financialReader: BillingDashboardKpiFinancialReader) {}

  getContractedMrr(window: BillingKpiProducerWindow) {
    return this.financialReader.getContractedMrr(window);
  }

  getInvoicedRecurring(window: BillingKpiProducerWindow) {
    return this.financialReader.getInvoicedRecurring(window);
  }

  getUsageEstimate(window: BillingKpiProducerWindow) {
    return this.financialReader.getUsageEstimate(window);
  }

  getCollectedCash(window: BillingKpiProducerWindow) {
    return this.financialReader.getCollectedCash(window);
  }

  getReceivables(asOf: Date) {
    return this.financialReader.getReceivables(asOf);
  }

  getReconciliationDriftCount(_asOf: Date) {
    return Promise.resolve(billingKpiProducerBlockedExternal());
  }

  getCommercialClassification(orgId: string) {
    return this.financialReader.getCommercialClassification(orgId);
  }

  getProductAttribution(window: BillingKpiProducerWindow) {
    return this.financialReader.getProductAttribution(window);
  }

  getBillingIncidentProjection() {
    return this.financialReader.getBillingIncidentProjection();
  }
}