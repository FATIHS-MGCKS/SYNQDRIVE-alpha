import { BillingService } from './billing.service';
import { InvoiceStatus } from '@prisma/client';
import { mapStripeInvoiceStatus } from './stripe-status.mapper';

describe('Billing invoice status mapping characterization', () => {
  const buildBillingService = () =>
    new BillingService({} as never, {} as never, {} as never, {} as never, {} as never);

  const baseInvoice = {
    id: 'inv-1',
    subscriptionId: 'sub-1',
    stripeInvoiceId: 'in_test',
    stripeMode: null,
    invoiceNumber: 'INV-001',
    amountCents: 9900,
    netAmountCents: 8319,
    discountAmountCents: 0,
    taxAmountCents: 1581,
    amountDueCents: 0,
    amountPaidCents: 9900,
    amountRemainingCents: 0,
    currency: 'eur',
    invoiceDate: new Date('2026-06-01T00:00:00.000Z'),
    dueDate: null,
    paidAt: null,
    periodStart: new Date('2026-05-01T00:00:00.000Z'),
    periodEnd: new Date('2026-06-01T00:00:00.000Z'),
    hostedInvoiceUrl: null,
    invoicePdfUrl: null,
    customerSnapshotJson: null,
    companySnapshotJson: null,
    billingAddressJson: null,
    taxIdSnapshot: null,
    finalizedAt: null,
    voidedAt: null,
    stripeCreatedAt: new Date('2026-06-01T00:00:00.000Z'),
    createdAt: new Date('2026-06-01T00:00:00.000Z'),
    updatedAt: new Date('2026-06-01T00:00:00.000Z'),
    lines: [],
  };

  it('maps PAID to displayStatus Paid', () => {
    const svc = buildBillingService();
    const formatted = svc.formatInvoiceForApi({
      ...baseInvoice,
      status: InvoiceStatus.PAID,
      paidAt: new Date('2026-06-02'),
    });
    expect(formatted.displayStatus).toBe('Paid');
    expect(formatted.status).toBe(InvoiceStatus.PAID);
  });

  it('maps OPEN with future due date to Pending', () => {
    const svc = buildBillingService();
    const formatted = svc.formatInvoiceForApi({
      ...baseInvoice,
      status: InvoiceStatus.OPEN,
      dueDate: new Date('2099-12-31'),
    });
    expect(formatted.displayStatus).toBe('Pending');
  });

  it('maps OPEN with past due date to Overdue', () => {
    const svc = buildBillingService();
    const formatted = svc.formatInvoiceForApi({
      ...baseInvoice,
      status: InvoiceStatus.OPEN,
      dueDate: new Date('2020-01-01'),
    });
    expect(formatted.displayStatus).toBe('Overdue');
  });

  it('maps UNCOLLECTIBLE to Overdue display', () => {
    const svc = buildBillingService();
    const formatted = svc.formatInvoiceForApi({
      ...baseInvoice,
      status: InvoiceStatus.UNCOLLECTIBLE,
    });
    expect(formatted.displayStatus).toBe('Overdue');
  });

  it('maps VOID invoice to Void displayStatus — never Paid', () => {
    const svc = buildBillingService();
    const formatted = svc.formatInvoiceForApi({
      ...baseInvoice,
      status: InvoiceStatus.VOID,
    });
    expect(formatted.status).toBe(InvoiceStatus.VOID);
    expect(formatted.displayStatus).toBe('Void');
    expect(formatted.displayStatus).not.toBe('Paid');
  });

  it('maps Stripe void status to local VOID enum', () => {
    expect(mapStripeInvoiceStatus('void')).toBe('VOID');
  });

  it('maps unknown Stripe invoice status to DRAFT default', () => {
    expect(mapStripeInvoiceStatus('unknown_status')).toBe('DRAFT');
  });
});
