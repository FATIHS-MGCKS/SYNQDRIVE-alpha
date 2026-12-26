import { InvoiceStatus } from '@prisma/client';
import {
  findTenantInvoiceMirrorCat04Violations,
  TENANT_INVOICE_MIRROR_FORBIDDEN_RESPONSE_KEYS,
} from './tenant-billing-invoices.cat-04.util';
import { TenantBillingInvoicesService } from './tenant-billing-invoices.service';
import { TenantBillingErrorCode } from './domain/tenant-billing.errors';

describe('CAT-04 tenant invoice mirror DTO acceptance (SUB-P2-PR-044)', () => {
  const prisma = {
    billingSubscription: { findMany: jest.fn() },
    billingInvoice: { findMany: jest.fn(), count: jest.fn(), findUnique: jest.fn() },
  };

  let service: TenantBillingInvoicesService;

  const sensitiveSnapshot = {
    card: {
      number: '4242424242424242',
      cvc: '123',
      pan: '4242424242424242',
      exp_month: 12,
      exp_year: 2030,
    },
  };

  const baseInvoice = {
    id: 'inv-cat04',
    subscriptionId: 'sub-hidden',
    stripeInvoiceId: 'in_hidden',
    stripeMode: 'TEST' as const,
    invoiceNumber: 'RE-2026-CAT04',
    amountCents: 1190,
    netAmountCents: 1000,
    discountAmountCents: 0,
    taxAmountCents: 190,
    amountDueCents: 0,
    amountPaidCents: 1190,
    amountRemainingCents: 0,
    currency: 'EUR',
    status: InvoiceStatus.PAID,
    periodStart: new Date('2026-06-01'),
    periodEnd: new Date('2026-06-30'),
    stripeCreatedAt: new Date('2026-06-30'),
    finalizedAt: new Date('2026-06-30'),
    invoiceDate: new Date('2026-06-30'),
    dueDate: new Date('2026-07-14'),
    paidAt: new Date('2026-07-01'),
    voidedAt: null,
    hostedInvoiceUrl: 'https://invoice.stripe.com/i/cat04',
    invoicePdfUrl: 'https://pay.stripe.com/invoice/cat04/pdf',
    customerSnapshotJson: sensitiveSnapshot,
    companySnapshotJson: { companyName: 'Acme' },
    billingAddressJson: { line1: 'Street 1' },
    taxIdSnapshot: 'DE123',
    createdAt: new Date('2026-06-30'),
    updatedAt: new Date('2026-06-30'),
    lines: [
      {
        description: 'SynqDrive subscription',
        quantity: 1,
        unitAmountCents: 1000,
        netCents: 1000,
        subtotalCents: 1000,
        taxCents: 190,
        totalCents: 1190,
        periodStart: new Date('2026-06-01'),
        periodEnd: new Date('2026-06-30'),
      },
    ],
    subscription: { organizationId: 'org-a' },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new TenantBillingInvoicesService(prisma as never);
    prisma.billingSubscription.findMany.mockResolvedValue([{ id: 'sub-hidden' }]);
  });

  it('documents forbidden mirror keys for contract reviewers', () => {
    expect(TENANT_INVOICE_MIRROR_FORBIDDEN_RESPONSE_KEYS).toContain('customerSnapshotJson');
    expect(TENANT_INVOICE_MIRROR_FORBIDDEN_RESPONSE_KEYS).not.toContain('hasPdf');
  });

  it('list and detail responses exclude PAN/CVC and internal mirror fields (CAT-04)', async () => {
    prisma.billingInvoice.findMany.mockResolvedValue([baseInvoice]);
    prisma.billingInvoice.count.mockResolvedValue(1);
    prisma.billingInvoice.findUnique.mockResolvedValue(baseInvoice);

    const list = await service.listInvoices('org-a', { page: 1, limit: 5 });
    const detail = await service.getInvoiceDetail('org-a', 'inv-cat04');

    for (const payload of [list.data[0], detail, list]) {
      expect(findTenantInvoiceMirrorCat04Violations(payload)).toEqual([]);
    }
    expect(JSON.stringify(detail)).not.toMatch(/4242424242424242|"cvc"|"pan"|stripeInvoiceId/);
  });

  it('hosted/pdf url DTOs are Stripe-only and omit card payloads (CAT-04)', async () => {
    prisma.billingInvoice.findUnique.mockResolvedValue(baseInvoice);

    const hosted = await service.getHostedInvoiceUrl('org-a', 'inv-cat04');
    const pdf = await service.getInvoicePdfUrl('org-a', 'inv-cat04');

    expect(findTenantInvoiceMirrorCat04Violations(hosted)).toEqual([]);
    expect(findTenantInvoiceMirrorCat04Violations(pdf)).toEqual([]);
    expect(hosted.url).toMatch(/^https:\/\/invoice\.stripe\.com\//);
    expect(pdf.url).toMatch(/^https:\/\/pay\.stripe\.com\//);
  });

  it('fails closed on pdf when mirrored url is not permit-listed (JA-OBS-009)', async () => {
    prisma.billingInvoice.findUnique.mockResolvedValue({
      ...baseInvoice,
      invoicePdfUrl: 'https://attacker.example/invoice.pdf',
    });

    await expect(service.getInvoicePdfUrl('org-a', 'inv-cat04')).rejects.toMatchObject({
      response: { code: TenantBillingErrorCode.INVOICE_PDF_UNAVAILABLE },
    });
  });

  it('does not advertise pdf/hosted actions when mirror urls fail verification', async () => {
    prisma.billingInvoice.findMany.mockResolvedValue([
      {
        ...baseInvoice,
        hostedInvoiceUrl: 'https://evil.example/hosted',
        invoicePdfUrl: 'https://evil.example/pdf',
      },
    ]);
    prisma.billingInvoice.count.mockResolvedValue(1);

    const list = await service.listInvoices('org-a', { page: 1, limit: 5 });

    expect(list.data[0].hasHostedInvoice).toBe(false);
    expect(list.data[0].hasPdf).toBe(false);
  });
});