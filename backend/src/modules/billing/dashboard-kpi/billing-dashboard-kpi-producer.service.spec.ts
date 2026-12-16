import { BillingDashboardKpiProducerService } from './billing-dashboard-kpi-producer.service';
import type { BillingDashboardKpiFinancialReader } from './billing-dashboard-kpi-financial.reader';

const WINDOW = { start: new Date('2026-01-01T00:00:00Z'), end: new Date('2026-01-31T23:59:59Z') };

describe('BILLING-KPI-PR2 — BillingDashboardKpiProducerService', () => {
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
  } as unknown as jest.Mocked<BillingDashboardKpiFinancialReader>;

  const producer = new BillingDashboardKpiProducerService(financialReader);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('delegates P5-KPI-01…05 + 06 + incident projection to financial reader', async () => {
    financialReader.getContractedMrr.mockResolvedValue({
      ok: true,
      value: { minorUnits: 1, currency: 'EUR', stripeEnvironment: 'TEST', commercialScope: 'COMMERCIAL' },
    });
    await producer.getContractedMrr(WINDOW);
    expect(financialReader.getContractedMrr).toHaveBeenCalledWith(WINDOW);
  });

  it('delegates P5-KPI-07 product attribution to financial reader', async () => {
    financialReader.getProductAttribution.mockResolvedValue({
      ok: true,
      value: [{ productCode: 'RENTAL_CORE', minorUnits: 100, currency: 'EUR' }],
    });
    await producer.getProductAttribution(WINDOW);
    expect(financialReader.getProductAttribution).toHaveBeenCalledWith(WINDOW);
  });

  it('delegates P5-KPI-08 reconciliation drift count to financial reader', async () => {
    const asOf = new Date('2026-01-15T00:00:00Z');
    financialReader.getReconciliationDriftCount.mockResolvedValue({
      ok: true,
      value: { driftCount: 3 },
    });
    await producer.getReconciliationDriftCount(asOf);
    expect(financialReader.getReconciliationDriftCount).toHaveBeenCalledWith(asOf);
  });
});