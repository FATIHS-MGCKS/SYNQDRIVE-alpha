import { ConfigService } from '@nestjs/config';
import { BillingStatus } from '@prisma/client';
import { BillingDashboardKpiFinancialReader } from './billing-dashboard-kpi-financial.reader';

const WINDOW = { start: new Date('2026-01-01T00:00:00Z'), end: new Date('2026-01-31T23:59:59Z') };

describe('BillingDashboardKpiFinancialReader', () => {
  const organizationFindMany = jest.fn();
  const billingSubscriptionFindMany = jest.fn();
  const billingInvoiceFindMany = jest.fn();
  const billingInvoiceLineFindMany = jest.fn();
  const organizationFindUnique = jest.fn();

  const prisma = {
    organization: { findMany: organizationFindMany, findUnique: organizationFindUnique },
    billingSubscription: { findMany: billingSubscriptionFindMany, count: jest.fn() },
    billingInvoice: { findMany: billingInvoiceFindMany },
    billingInvoiceLine: { findMany: billingInvoiceLineFindMany },
    billingUsageSnapshot: { findMany: jest.fn().mockResolvedValue([]) },
    billingPayment: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn() },
    billingReconciliationDrift: { count: jest.fn() },
    stripeWebhookEvent: { count: jest.fn() },
    billingPaymentMethod: { findFirst: jest.fn() },
  };

  const config = {
    get: jest.fn((key: string) => (key === 'STRIPE_SECRET_KEY' ? 'sk_test_unit' : undefined)),
  } as unknown as ConfigService;

  const reader = new BillingDashboardKpiFinancialReader(prisma as never, config);

  beforeEach(() => {
    jest.clearAllMocks();
    organizationFindMany.mockResolvedValue([
      { id: 'org-commercial-a' },
      { id: 'org-sandbox-billing-e2e' },
    ]);
  });

  it('P5-FIN-01: sums contracted MRR for commercial orgs in TEST stripe mode only', async () => {
    billingSubscriptionFindMany.mockResolvedValue([
      {
        organizationId: 'org-commercial-a',
        status: BillingStatus.ACTIVE,
        invoices: [{ amountCents: 1200, currency: 'EUR' }],
      },
    ]);

    const result = await reader.getContractedMrr(WINDOW);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toMatchObject({
        minorUnits: 1200,
        currency: 'EUR',
        stripeEnvironment: 'TEST',
        commercialScope: 'COMMERCIAL',
      });
    }

    expect(billingSubscriptionFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organizationId: { in: ['org-commercial-a'] },
          stripeMode: 'TEST',
        }),
      }),
    );
  });

  it('P5-FIN-02: returns invoiced recurring totals within window', async () => {
    billingInvoiceFindMany.mockResolvedValue([
      { id: 'inv-1', amountCents: 500, currency: 'EUR' },
      { id: 'inv-2', amountCents: 300, currency: 'EUR' },
    ]);

    const result = await reader.getInvoicedRecurring(WINDOW);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.minorUnits).toBe(800);
      expect(result.value.invoiceCount).toBe(2);
    }
  });

  it('rejects invalid windows', async () => {
    const result = await reader.getContractedMrr({
      start: new Date('2026-02-01T00:00:00Z'),
      end: new Date('2026-01-01T00:00:00Z'),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('INVALID_WINDOW');
    }
  });

  it('P5-FIN-07: aggregates product attribution by catalog product key', async () => {
    billingInvoiceLineFindMany.mockResolvedValue([
      {
        totalCents: 400,
        productSnapshotJson: null,
        invoice: { currency: 'EUR' },
        subscriptionItem: { billingProduct: { key: 'RENTAL_CORE' } },
      },
      {
        totalCents: 150,
        productSnapshotJson: null,
        invoice: { currency: 'EUR' },
        subscriptionItem: { billingProduct: { key: 'RENTAL_CORE' } },
      },
      {
        totalCents: 90,
        productSnapshotJson: { productKey: 'TELEMATICS_ADDON' },
        invoice: { currency: 'EUR' },
        subscriptionItem: null,
      },
    ]);

    const result = await reader.getProductAttribution(WINDOW);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toEqual([
        { productCode: 'RENTAL_CORE', minorUnits: 550, currency: 'EUR' },
        { productCode: 'TELEMATICS_ADDON', minorUnits: 90, currency: 'EUR' },
      ]);
    }
  });

  it('P5-FIN-08: counts open reconciliation drifts for commercial orgs in TEST stripe mode', async () => {
    const asOf = new Date('2026-01-15T00:00:00Z');
    (prisma.billingReconciliationDrift.count as jest.Mock).mockResolvedValue(2);

    const result = await reader.getReconciliationDriftCount(asOf);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.driftCount).toBe(2);
    }

    expect(prisma.billingReconciliationDrift.count).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organizationId: { in: ['org-commercial-a'] },
          stripeMode: 'TEST',
          detectedAt: { lte: asOf },
        }),
      }),
    );
  });

  it('P5-FIN-06: classifies platform sentinel without DB lookup', async () => {
    const result = await reader.getCommercialClassification('__SYNQDRIVE_PLATFORM_AGGREGATE__');
    expect(result).toEqual({ ok: true, value: 'COMMERCIAL' });
    expect(organizationFindUnique).not.toHaveBeenCalled();
  });
});