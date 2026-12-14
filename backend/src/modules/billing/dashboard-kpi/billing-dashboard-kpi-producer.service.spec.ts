import { BillingDashboardKpiProducerService } from './billing-dashboard-kpi-producer.service';
import { billingKpiProducerBlockedExternal } from './billing-dashboard-kpi-producer.types';

const WINDOW = { start: new Date('2026-01-01T00:00:00Z'), end: new Date('2026-01-31T23:59:59Z') };

describe('BILLING-KPI-PR1 — BillingDashboardKpiProducerService', () => {
  const producer = new BillingDashboardKpiProducerService();

  it('exposes all 9 contract methods fail-closed (no fabricated KPI values)', async () => {
    const blocked = billingKpiProducerBlockedExternal();
    expect(await producer.getContractedMrr(WINDOW)).toEqual(blocked);
    expect(await producer.getInvoicedRecurring(WINDOW)).toEqual(blocked);
    expect(await producer.getUsageEstimate(WINDOW)).toEqual(blocked);
    expect(await producer.getCollectedCash(WINDOW)).toEqual(blocked);
    expect(await producer.getReceivables(new Date())).toEqual(blocked);
    expect(await producer.getReconciliationDriftCount(new Date())).toEqual(blocked);
    expect(await producer.getCommercialClassification('org-1')).toEqual(blocked);
    expect(await producer.getProductAttribution(WINDOW)).toEqual(blocked);
    expect(await producer.getBillingIncidentProjection()).toEqual(blocked);
  });
});