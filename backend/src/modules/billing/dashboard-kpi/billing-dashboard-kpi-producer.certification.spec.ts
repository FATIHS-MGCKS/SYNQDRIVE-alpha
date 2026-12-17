import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BillingDashboardKpiProducerService } from './billing-dashboard-kpi-producer.service';
import { billingKpiProducerOk } from './billing-dashboard-kpi-producer.types';

const WINDOW = { start: new Date('2026-01-01T00:00:00Z'), end: new Date('2026-01-31T23:59:59Z') };
const AS_OF = new Date('2026-01-15T00:00:00Z');

describe('BILLING-KPI-PR6 — producer terminal certification', () => {
  const financialReader = {
    getContractedMrr: jest.fn(),
    getInvoicedRecurring: jest.fn(),
    getUsageEstimate: jest.fn(),
    getCollectedCash: jest.fn(),
    getReceivables: jest.fn(),
    getReconciliationDriftCount: jest.fn(),
    getCommercialClassification: jest.fn(),
    getProductAttribution: jest.fn(),
    getBillingIncidentProjection: jest.fn(),
  };

  const producer = new BillingDashboardKpiProducerService(financialReader as never);

  beforeEach(() => {
    jest.clearAllMocks();
    financialReader.getContractedMrr.mockResolvedValue(
      billingKpiProducerOk({
        minorUnits: 1,
        currency: 'EUR',
        stripeEnvironment: 'TEST',
        commercialScope: 'COMMERCIAL',
      }),
    );
    financialReader.getInvoicedRecurring.mockResolvedValue(
      billingKpiProducerOk({
        minorUnits: 1,
        currency: 'EUR',
        stripeEnvironment: 'TEST',
        commercialScope: 'COMMERCIAL',
        invoiceCount: 1,
      }),
    );
    financialReader.getUsageEstimate.mockResolvedValue(
      billingKpiProducerOk({ minorUnits: 0, currency: 'EUR', confidence: 'UNKNOWN' }),
    );
    financialReader.getCollectedCash.mockResolvedValue(billingKpiProducerOk({ minorUnits: 0, currency: 'EUR' }));
    financialReader.getReceivables.mockResolvedValue(billingKpiProducerOk({ minorUnits: 0, currency: 'EUR' }));
    financialReader.getReconciliationDriftCount.mockResolvedValue(billingKpiProducerOk({ driftCount: 0 }));
    financialReader.getCommercialClassification.mockResolvedValue(billingKpiProducerOk('COMMERCIAL'));
    financialReader.getProductAttribution.mockResolvedValue(billingKpiProducerOk([]));
    financialReader.getBillingIncidentProjection.mockResolvedValue(
      billingKpiProducerOk({
        failedPayments: 0,
        reconciliationDrifts: 0,
        pastDueSubscriptions: 0,
        stripeSyncErrors: 0,
        missingPaymentMethods: 0,
      }),
    );
  });

  it('exposes all nine BillingDashboardKpiPort producer methods', async () => {
    await producer.getContractedMrr(WINDOW);
    await producer.getInvoicedRecurring(WINDOW);
    await producer.getUsageEstimate(WINDOW);
    await producer.getCollectedCash(WINDOW);
    await producer.getReceivables(AS_OF);
    await producer.getReconciliationDriftCount(AS_OF);
    await producer.getCommercialClassification('org-1');
    await producer.getProductAttribution(WINDOW);
    await producer.getBillingIncidentProjection();

    expect(financialReader.getBillingIncidentProjection).toHaveBeenCalled();
    expect(financialReader.getProductAttribution).toHaveBeenCalled();
    expect(financialReader.getReconciliationDriftCount).toHaveBeenCalled();
  });

  it('certifies no producer method returns BLOCKED_EXTERNAL when reader succeeds', async () => {
    const results = await Promise.all([
      producer.getContractedMrr(WINDOW),
      producer.getInvoicedRecurring(WINDOW),
      producer.getUsageEstimate(WINDOW),
      producer.getCollectedCash(WINDOW),
      producer.getReceivables(AS_OF),
      producer.getReconciliationDriftCount(AS_OF),
      producer.getCommercialClassification('org-1'),
      producer.getProductAttribution(WINDOW),
      producer.getBillingIncidentProjection(),
    ]);
    for (const result of results) {
      expect(result.ok).toBe(true);
    }
  });

  it('pins terminal certification evidence artifact on disk', () => {
    const path = join(
      process.cwd(),
      '../architecture/billing-saas/plans/evidence/BILLING_DASHBOARD_KPI_PRODUCER_TERMINAL_CERTIFICATION_2026-12-16.md',
    );
    const body = readFileSync(path, 'utf8');
    expect(body).toContain('BILLING-KPI-PR6');
    expect(body).toContain('74b238ff7a2f1ae56b8424685aadd08f9fe24f21e35103f24e9b02c638c229f7');
  });
});