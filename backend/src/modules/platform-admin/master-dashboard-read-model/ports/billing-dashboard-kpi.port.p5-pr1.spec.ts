import { billingKpiBlockedExternal } from './billing-dashboard-kpi.types';
import { BillingDashboardKpiProducerService } from '@modules/billing/dashboard-kpi/billing-dashboard-kpi-producer.service';
import { createBlockedBillingDashboardKpiFinancialReaderMock } from '@modules/billing/dashboard-kpi/testing/billing-dashboard-kpi-financial.reader.mock';
import { BillingDashboardKpiProducerAdapter } from './billing-dashboard-kpi-producer.adapter';

const WINDOW = { start: new Date('2026-01-01T00:00:00Z'), end: new Date('2026-01-31T23:59:59Z') };

describe('P5-PR1 — BillingDashboardKpiPort consumer (P5-PRD-01 / P5-GATE-01)', () => {
  const adapter = new BillingDashboardKpiProducerAdapter(
    new BillingDashboardKpiProducerService(createBlockedBillingDashboardKpiFinancialReaderMock()),
  );

  it('P5-PRD-01: exposes getProductAttribution on consumer port', async () => {
    const result = await adapter.getProductAttribution(WINDOW);
    expect(result).toEqual(billingKpiBlockedExternal());
  });

  it('P6-PR2: getBillingIncidentProjection fail-closed on stub', async () => {
    expect(await adapter.getBillingIncidentProjection()).toEqual(billingKpiBlockedExternal());
  });

  it('fail-closed stub returns BLOCKED_EXTERNAL for all port methods', async () => {
    expect(await adapter.getContractedMrr(WINDOW)).toEqual(billingKpiBlockedExternal());
    expect(await adapter.getInvoicedRecurring(WINDOW)).toEqual(billingKpiBlockedExternal());
    expect(await adapter.getUsageEstimate(WINDOW)).toEqual(billingKpiBlockedExternal());
    expect(await adapter.getCollectedCash(WINDOW)).toEqual(billingKpiBlockedExternal());
    expect(await adapter.getReceivables(new Date())).toEqual(billingKpiBlockedExternal());
    expect(await adapter.getReconciliationDriftCount(new Date())).toEqual(billingKpiBlockedExternal());
    expect(await adapter.getCommercialClassification('org-1')).toEqual(billingKpiBlockedExternal());
  });
});