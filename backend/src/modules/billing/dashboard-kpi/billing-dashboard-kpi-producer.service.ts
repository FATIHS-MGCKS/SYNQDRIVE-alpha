import { Injectable } from '@nestjs/common';
import { billingKpiProducerBlockedExternal, type BillingKpiProducerWindow } from './billing-dashboard-kpi-producer.types';

/**
 * BILLING-KPI-PR1 — Billing module producer shell for BillingDashboardKpiPort v1 (9 methods).
 * Returns BLOCKED_EXTERNAL until BILLING-KPI-PR2…PR6 implement real aggregates (no fabricated KPI values).
 */
@Injectable()
export class BillingDashboardKpiProducerService {
  getContractedMrr(_window: BillingKpiProducerWindow) {
    return Promise.resolve(billingKpiProducerBlockedExternal());
  }

  getInvoicedRecurring(_window: BillingKpiProducerWindow) {
    return Promise.resolve(billingKpiProducerBlockedExternal());
  }

  getUsageEstimate(_window: BillingKpiProducerWindow) {
    return Promise.resolve(billingKpiProducerBlockedExternal());
  }

  getCollectedCash(_window: BillingKpiProducerWindow) {
    return Promise.resolve(billingKpiProducerBlockedExternal());
  }

  getReceivables(_asOf: Date) {
    return Promise.resolve(billingKpiProducerBlockedExternal());
  }

  getReconciliationDriftCount(_asOf: Date) {
    return Promise.resolve(billingKpiProducerBlockedExternal());
  }

  getCommercialClassification(_orgId: string) {
    return Promise.resolve(billingKpiProducerBlockedExternal());
  }

  getProductAttribution(_window: BillingKpiProducerWindow) {
    return Promise.resolve(billingKpiProducerBlockedExternal());
  }

  getBillingIncidentProjection() {
    return Promise.resolve(billingKpiProducerBlockedExternal());
  }
}