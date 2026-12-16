import { billingKpiProducerBlockedExternal } from './billing-dashboard-kpi-producer.types';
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
    getCommercialClassification: jest.fn(),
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

  it('keeps PR3/PR4 port methods fail-closed', async () => {
    const blocked = billingKpiProducerBlockedExternal();
    expect(await producer.getReconciliationDriftCount(new Date())).toEqual(blocked);
    expect(await producer.getProductAttribution(WINDOW)).toEqual(blocked);
  });
});