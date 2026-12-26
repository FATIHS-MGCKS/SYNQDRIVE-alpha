import { BillingService } from './billing.service';
import { InvoiceStatus } from '@prisma/client';
import {
  assertLegacySubscriptionCreateAllowed,
  BILLING_LEGACY_SUBSCRIPTION_CREATE_BLOCKED_CODE,
  BILLING_LIFECYCLE_COMMAND_INGRESS_HTTP_PATH,
  isLegacySubscriptionCreateBypassRetired,
  LegacySubscriptionCreateRetiredHttpException,
} from './billing.service';

describe('BillingService legacy subscription create bypass retirement', () => {
  const env = { ...process.env };

  afterEach(() => {
    process.env = { ...env };
  });

  it('allows legacy create when ingress disabled and cutover flag off', () => {
    delete process.env.BILLING_LEGACY_CREATE_BLOCKED;
    delete process.env.BILLING_LIFECYCLE_INGRESS_ENABLED;
    delete process.env.BILLING_LIFECYCLE_INGRESS_SHADOW;
    expect(isLegacySubscriptionCreateBypassRetired()).toBe(false);
    expect(() => assertLegacySubscriptionCreateAllowed()).not.toThrow();
  });

  it('blocks legacy create when BILLING_LEGACY_CREATE_BLOCKED=true', () => {
    process.env.BILLING_LEGACY_CREATE_BLOCKED = 'true';
    expect(isLegacySubscriptionCreateBypassRetired()).toBe(true);
    expect(() => assertLegacySubscriptionCreateAllowed()).toThrow(
      LegacySubscriptionCreateRetiredHttpException,
    );
    try {
      assertLegacySubscriptionCreateAllowed();
    } catch (error) {
      const response = (error as LegacySubscriptionCreateRetiredHttpException).getResponse() as Record<
        string,
        unknown
      >;
      expect(response.code).toBe(BILLING_LEGACY_SUBSCRIPTION_CREATE_BLOCKED_CODE);
      expect(response.lifecycleCommandIngressPath).toBe(BILLING_LIFECYCLE_COMMAND_INGRESS_HTTP_PATH);
      expect((error as LegacySubscriptionCreateRetiredHttpException).getStatus()).toBe(410);
    }
  });

  it('blocks legacy create when lifecycle ingress is active', () => {
    process.env.BILLING_LIFECYCLE_INGRESS_ENABLED = 'true';
    delete process.env.BILLING_LEGACY_CREATE_BLOCKED;
    expect(isLegacySubscriptionCreateBypassRetired()).toBe(true);
    expect(() => assertLegacySubscriptionCreateAllowed()).toThrow(
      LegacySubscriptionCreateRetiredHttpException,
    );
  });

  it('createSubscription surfaces HTTP 410 when bypass retired', async () => {
    process.env.BILLING_LEGACY_CREATE_BLOCKED = 'true';
    const prisma = { billingSubscription: { create: jest.fn() } };
    const svc = new BillingService(
      prisma as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    await expect(
      svc.createSubscription('org-1', 'cus_1', 'sub_1', 'actor-1'),
    ).rejects.toBeInstanceOf(LegacySubscriptionCreateRetiredHttpException);
    expect(prisma.billingSubscription.create).not.toHaveBeenCalled();
  });
});

describe('BillingService.formatInvoice legacy safety', () => {
  const build = () => {
    const prisma = {} as any;
    const usageService = {} as any;
    const pricebookService = {} as any;
    const audit = {} as any;
    const svc = new BillingService(prisma, usageService, pricebookService, audit, {} as never);
    return svc as any;
  };

  it('does not crash for legacy invoices without line items', () => {
    const svc = build();
    const formatted = svc.formatInvoice({
      id: 'inv-1',
      subscriptionId: 'sub-1',
      stripeInvoiceId: null,
      amountCents: 9900,
      currency: 'eur',
      status: InvoiceStatus.PAID,
      invoiceDate: new Date('2026-05-01T00:00:00.000Z'),
      dueDate: null,
      paidAt: new Date('2026-05-02T00:00:00.000Z'),
      invoicePdfUrl: null,
      createdAt: new Date('2026-05-01T00:00:00.000Z'),
      updatedAt: new Date('2026-05-01T00:00:00.000Z'),
      lines: undefined,
    });

    expect(formatted.netAmountCents).toBe(9900);
    expect(formatted.invoiceLines).toEqual([]);
    expect(formatted.periodStart).toBeNull();
  });
});
