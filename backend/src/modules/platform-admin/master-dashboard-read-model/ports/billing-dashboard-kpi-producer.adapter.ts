import { Injectable } from '@nestjs/common';
import { BillingDashboardKpiProducerService } from '@modules/billing/dashboard-kpi/billing-dashboard-kpi-producer.service';
import type { BillingDashboardKpiPort } from './billing-dashboard-kpi.port';

/** BILLING-KPI-PR1 — consumer binds Billing module producer (fail-closed until PR2…PR6). */
@Injectable()
export class BillingDashboardKpiProducerAdapter implements BillingDashboardKpiPort {
  constructor(private readonly producer: BillingDashboardKpiProducerService) {}

  getContractedMrr(window: Parameters<BillingDashboardKpiPort['getContractedMrr']>[0]) {
    return this.producer.getContractedMrr(window);
  }

  getInvoicedRecurring(window: Parameters<BillingDashboardKpiPort['getInvoicedRecurring']>[0]) {
    return this.producer.getInvoicedRecurring(window);
  }

  getUsageEstimate(window: Parameters<BillingDashboardKpiPort['getUsageEstimate']>[0]) {
    return this.producer.getUsageEstimate(window);
  }

  getCollectedCash(window: Parameters<BillingDashboardKpiPort['getCollectedCash']>[0]) {
    return this.producer.getCollectedCash(window);
  }

  getReceivables(asOf: Parameters<BillingDashboardKpiPort['getReceivables']>[0]) {
    return this.producer.getReceivables(asOf);
  }

  getReconciliationDriftCount(asOf: Parameters<BillingDashboardKpiPort['getReconciliationDriftCount']>[0]) {
    return this.producer.getReconciliationDriftCount(asOf);
  }

  getCommercialClassification(orgId: Parameters<BillingDashboardKpiPort['getCommercialClassification']>[0]) {
    return this.producer.getCommercialClassification(orgId);
  }

  getProductAttribution(window: Parameters<BillingDashboardKpiPort['getProductAttribution']>[0]) {
    return this.producer.getProductAttribution(window);
  }

  getBillingIncidentProjection() {
    return this.producer.getBillingIncidentProjection();
  }
}