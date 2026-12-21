import { InvoiceStatus } from '@prisma/client';
import Stripe from 'stripe';
import { resolveStripeInvoiceSubscriptionId } from './domain/stripe-invoice-mirror';
import { isSupportedStripeBillingWebhookEvent } from './domain/stripe-webhook-matrix';
import { TenantBillingErrorCode } from './domain/tenant-billing.errors';
import { StripeInvoiceMirrorService } from './stripe-invoice-mirror.service';
import { TenantBillingInvoicesService } from './tenant-billing-invoices.service';

describe('JA-STI-04 invoice mirror acceptance (ACC-JA-STI-04)', () => {
  it('accepts invoice.updated webhooks and resolves subscription refs for mirror ingest', () => {
    expect(isSupportedStripeBillingWebhookEvent('invoice.updated')).toBe(true);

    const invoice = {
      id: 'in_ja',
      subscription: null,
      parent: { subscription_details: { subscription: 'sub_ja' } },
    } as unknown as Stripe.Invoice;

    expect(resolveStripeInvoiceSubscriptionId(invoice)).toBe('sub_ja');
  });

  it('returns distinct hosted-invoice unavailable vs invoice-not-found codes', async () => {
    const prisma = {
      billingSubscription: { findMany: jest.fn().mockResolvedValue([{ id: 'sub-1' }]) },
      billingInvoice: {
        findMany: jest.fn(),
        count: jest.fn(),
        findUnique: jest.fn(),
      },
    };

    const tenantInvoices = new TenantBillingInvoicesService(prisma as never);

    prisma.billingInvoice.findUnique.mockResolvedValueOnce({
      id: 'inv-missing-org',
      subscription: { organizationId: 'org-b' },
    });
    await expect(tenantInvoices.getHostedInvoiceUrl('org-a', 'inv-missing-org')).rejects.toMatchObject({
      response: { code: TenantBillingErrorCode.INVOICE_NOT_FOUND },
    });

    prisma.billingInvoice.findUnique.mockResolvedValueOnce({
      id: 'inv-1',
      hostedInvoiceUrl: null,
      subscription: { organizationId: 'org-a' },
    });
    await expect(tenantInvoices.getHostedInvoiceUrl('org-a', 'inv-1')).rejects.toMatchObject({
      response: { code: TenantBillingErrorCode.HOSTED_INVOICE_UNAVAILABLE },
    });
  });

  it('refreshes mirrored hosted URLs on invoice.updated when local row exists (ACC-F012/F013)', async () => {
    const tx = {
      billingInvoice: { update: jest.fn() },
      billingInvoiceLine: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
        update: jest.fn(),
      },
    };

    const prisma = {
      billingSubscription: {
        findFirst: jest.fn().mockResolvedValue(null),
        findUnique: jest.fn().mockResolvedValue({
          id: 'local-sub',
          organizationId: 'org-a',
          stripeSubscriptionId: 'sub_1',
          stripeMode: 'TEST',
        }),
      },
      organization: {
        findUnique: jest.fn().mockResolvedValue({
          companyName: 'Acme',
          legalCompanyName: null,
          vatId: null,
          taxId: null,
          taxNumber: null,
          invoiceEmail: null,
          address: null,
          city: null,
          state: null,
          zip: null,
          country: 'DE',
        }),
      },
      billingInvoice: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'local-inv',
          subscriptionId: 'local-sub',
          customerSnapshotJson: null,
          companySnapshotJson: null,
          billingAddressJson: null,
          taxIdSnapshot: null,
        }),
      },
      $transaction: jest.fn(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx)),
    };

    const mirror = new StripeInvoiceMirrorService(prisma as never);

    const stripeInvoice = {
      id: 'in_updated',
      customer: 'cus_1',
      subscription: null,
      livemode: false,
      status: 'open',
      number: 'INV-1',
      subtotal: 0,
      tax: 0,
      total: 0,
      amount_due: 0,
      amount_paid: 0,
      amount_remaining: 0,
      currency: 'eur',
      created: 1_700_000_000,
      hosted_invoice_url: 'https://invoice.stripe.com/i/ja-sti-04',
      invoice_pdf: 'https://pay.stripe.com/invoice/pdf/ja-sti-04',
      lines: { data: [] },
      status_transitions: {},
      total_discount_amounts: [],
    } as unknown as Stripe.Invoice;

    const id = await mirror.mirrorStripeInvoice(stripeInvoice);

    expect(id).toBe('local-inv');
    expect(tx.billingInvoice.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          hostedInvoiceUrl: 'https://invoice.stripe.com/i/ja-sti-04',
          status: InvoiceStatus.OPEN,
        }),
      }),
    );
  });
});