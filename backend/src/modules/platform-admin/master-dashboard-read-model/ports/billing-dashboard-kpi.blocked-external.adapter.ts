import { Injectable } from '@nestjs/common';
import type { BillingDashboardKpiPort } from './billing-dashboard-kpi.port';
import { billingKpiBlockedExternal } from './billing-dashboard-kpi.types';

/** P5-PR1 consumer stub — fail-closed until Billing producer is certified. */
@Injectable()
export class BillingDashboardKpiBlockedExternalAdapter implements BillingDashboardKpiPort {
  getContractedMrr(_window: Parameters<BillingDashboardKpiPort['getContractedMrr']>[0]) {
    return Promise.resolve(billingKpiBlockedExternal());
  }

  getInvoicedRecurring(_window: Parameters<BillingDashboardKpiPort['getInvoicedRecurring']>[0]) {
    return Promise.resolve(billingKpiBlockedExternal());
  }

  getUsageEstimate(_window: Parameters<BillingDashboardKpiPort['getUsageEstimate']>[0]) {
    return Promise.resolve(billingKpiBlockedExternal());
  }

  getCollectedCash(_window: Parameters<BillingDashboardKpiPort['getCollectedCash']>[0]) {
    return Promise.resolve(billingKpiBlockedExternal());
  }

  getReceivables(_asOf: Parameters<BillingDashboardKpiPort['getReceivables']>[0]) {
    return Promise.resolve(billingKpiBlockedExternal());
  }

  getReconciliationDriftCount(_asOf: Parameters<BillingDashboardKpiPort['getReconciliationDriftCount']>[0]) {
    return Promise.resolve(billingKpiBlockedExternal());
  }

  getCommercialClassification(_orgId: Parameters<BillingDashboardKpiPort['getCommercialClassification']>[0]) {
    return Promise.resolve(billingKpiBlockedExternal());
  }

  getProductAttribution(_window: Parameters<BillingDashboardKpiPort['getProductAttribution']>[0]) {
    return Promise.resolve(billingKpiBlockedExternal());
  }

  getBillingIncidentProjection() {
    return Promise.resolve(billingKpiBlockedExternal());
  }
}