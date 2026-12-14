/**
 * BILLING-KPI-PR2 — disposable PostgreSQL integration for P5-KPI-01…06 producer reads.
 */
import {
  BillingStatus,
  BillingStripeMode,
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
});