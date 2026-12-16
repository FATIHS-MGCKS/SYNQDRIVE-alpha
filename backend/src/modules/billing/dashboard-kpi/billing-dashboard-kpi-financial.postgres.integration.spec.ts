/**
 * BILLING-KPI-PR2/PR3/PR4 — disposable PostgreSQL integration for P5-KPI-01…08 producer reads.
 */
import {
  BillingCatalogStatus,
  BillingProductRole,
  BillingReconciliationDriftSeverity,
  BillingReconciliationDriftType,
  BillingStatus,
  BillingStripeMode,
  BillingSubscriptionItemRole,
  BillingSubscriptionItemStatus,
  BusinessType,
  InvoiceStatus,
  PrismaClient,
} from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { assertPricebookPublishDisposablePostgres } from '../testing/pricebook-publish-disposable-postgres-preflight';
import { BillingDashboardKpiFinancialReader } from './billing-dashboard-kpi-financial.reader';

const OPT_IN = 'BILLING_DASHBOARD_KPI_POSTGRES_INTEGRATION';
const LIVE = process.env[OPT_IN] === '1';

const WINDOW = {
  start: new Date('2026-01-01T00:00:00.000Z'),
  end: new Date('2026-01-31T23:59:59.999Z'),
};

(LIVE ? describe : describe.skip)('Billing dashboard KPI financial reader (PostgreSQL)', () => {
  jest.setTimeout(120_000);
  const prisma = new PrismaClient();
  const config = { get: (key: string) => (key === 'STRIPE_SECRET_KEY' ? 'sk_test_pg' : undefined) } as ConfigService;
  const reader = new BillingDashboardKpiFinancialReader(prisma as never, config);

  beforeAll(() => {
    assertPricebookPublishDisposablePostgres(OPT_IN);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('P5-KPI-01: contracted MRR excludes sandbox org and honors stripeMode TEST', async () => {
    const commercial = await prisma.organization.create({
      data: { companyName: `KPI Commercial ${Date.now()}`, businessType: BusinessType.RENTAL },
    });
    const sandboxOrgId = `org-sandbox-kpi-${randomUUID()}`;
    const sandbox = await prisma.organization.create({
      data: {
        id: sandboxOrgId,
        companyName: 'Sandbox replay org',
        businessType: BusinessType.RENTAL,
      },
    });

    const commercialSub = await prisma.billingSubscription.create({
      data: {
        organizationId: commercial.id,
        status: BillingStatus.ACTIVE,
        stripeMode: BillingStripeMode.TEST,
      },
    });
    await prisma.billingInvoice.create({
      data: {
        subscriptionId: commercialSub.id,
        amountCents: 4_200,
        currency: 'EUR',
        status: InvoiceStatus.PAID,
        invoiceDate: new Date('2026-01-15T00:00:00.000Z'),
        stripeMode: BillingStripeMode.TEST,
      },
    });

    const sandboxSub = await prisma.billingSubscription.create({
      data: {
        organizationId: sandbox.id,
        status: BillingStatus.ACTIVE,
        stripeMode: BillingStripeMode.TEST,
      },
    });
    await prisma.billingInvoice.create({
      data: {
        subscriptionId: sandboxSub.id,
        amountCents: 9_999,
        currency: 'EUR',
        status: InvoiceStatus.PAID,
        invoiceDate: new Date('2026-01-15T00:00:00.000Z'),
        stripeMode: BillingStripeMode.TEST,
      },
    });

    const result = await reader.getContractedMrr(WINDOW);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.minorUnits).toBe(4_200);
      expect(result.value.stripeEnvironment).toBe('TEST');
      expect(result.value.commercialScope).toBe('COMMERCIAL');
    }
  });

  it('P5-KPI-07: product attribution sums invoice lines by BillingCatalogProduct.key', async () => {
    const commercial = await prisma.organization.create({
      data: { companyName: `KPI Attr ${Date.now()}`, businessType: BusinessType.RENTAL },
    });
    const product = await prisma.billingCatalogProduct.upsert({
      where: { key: 'RENTAL' },
      create: {
        key: 'RENTAL',
        name: 'RENTAL',
        productRole: BillingProductRole.BASE_PLAN,
        status: BillingCatalogStatus.ACTIVE,
      },
      update: {},
    });
    const commercialSub = await prisma.billingSubscription.create({
      data: {
        organizationId: commercial.id,
        status: BillingStatus.ACTIVE,
        stripeMode: BillingStripeMode.TEST,
      },
    });
    const item = await prisma.billingSubscriptionItem.create({
      data: {
        subscriptionId: commercialSub.id,
        organizationId: commercial.id,
        billingProductId: product.id,
        itemRole: BillingSubscriptionItemRole.BASE_PLAN,
        status: BillingSubscriptionItemStatus.ACTIVE,
        validFrom: new Date('2025-12-01T00:00:00.000Z'),
        quantity: 1,
        stripeMode: BillingStripeMode.TEST,
      },
    });
    const invoice = await prisma.billingInvoice.create({
      data: {
        subscriptionId: commercialSub.id,
        amountCents: 2_500,
        currency: 'EUR',
        status: InvoiceStatus.PAID,
        invoiceDate: new Date('2026-01-10T00:00:00.000Z'),
        stripeMode: BillingStripeMode.TEST,
      },
    });
    await prisma.billingInvoiceLine.create({
      data: {
        invoiceId: invoice.id,
        subscriptionItemId: item.id,
        description: 'Core subscription',
        quantity: 1,
        subtotalCents: 2_500,
        totalCents: 2_500,
        stripeMode: BillingStripeMode.TEST,
      },
    });

    const result = await reader.getProductAttribution(WINDOW);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toEqual([
        { productCode: product.key, minorUnits: 2_500, currency: 'EUR' },
      ]);
    }
  });

  it('P5-KPI-08: reconciliation drift count excludes resolved and sandbox-scoped drifts', async () => {
    const commercial = await prisma.organization.create({
      data: { companyName: `KPI Drift ${Date.now()}`, businessType: BusinessType.RENTAL },
    });
    const sandboxOrgId = `org-sandbox-drift-${randomUUID()}`;
    await prisma.organization.create({
      data: {
        id: sandboxOrgId,
        companyName: 'Sandbox drift org',
        businessType: BusinessType.RENTAL,
      },
    });
    const asOf = new Date('2026-01-20T00:00:00.000Z');
    await prisma.billingReconciliationDrift.createMany({
      data: [
        {
          organizationId: commercial.id,
          driftType: BillingReconciliationDriftType.STATUS_MISMATCH,
          severity: BillingReconciliationDriftSeverity.WARNING,
          suggestedAction: 'review',
          detectedAt: new Date('2026-01-10T00:00:00.000Z'),
          stripeMode: BillingStripeMode.TEST,
        },
        {
          organizationId: commercial.id,
          driftType: BillingReconciliationDriftType.STATUS_MISMATCH,
          severity: BillingReconciliationDriftSeverity.INFO,
          suggestedAction: 'review',
          detectedAt: new Date('2026-01-12T00:00:00.000Z'),
          resolvedAt: new Date('2026-01-18T00:00:00.000Z'),
          stripeMode: BillingStripeMode.TEST,
        },
        {
          organizationId: sandboxOrgId,
          driftType: BillingReconciliationDriftType.STATUS_MISMATCH,
          severity: BillingReconciliationDriftSeverity.CRITICAL,
          suggestedAction: 'review',
          detectedAt: new Date('2026-01-11T00:00:00.000Z'),
          stripeMode: BillingStripeMode.TEST,
        },
      ],
    });

    const result = await reader.getReconciliationDriftCount(asOf);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.driftCount).toBe(1);
    }
  });
});