import type Stripe from 'stripe';
import { validateCbePayload, type CbeLifecycleCommandV1 } from '../contracts/cbe';
import { buildBillingOutboxIdempotencyKey } from './billing-outbox';
import { resolveStripeInvoiceSubscriptionId } from './stripe-invoice-mirror';

/** STI-F016: SYNQDRIVE does not operate a first-party dunning scheduler; automatic retries are Stripe Smart Retry. */
export const STRIPE_DUNNING_RETRY_AUTHORITY = 'STRIPE_SMART_RETRY' as const;

export const OPD01_PROVIDER_SETTLEMENT_EVIDENCE_SCHEMA = 'cbe.sti.opd01-provider-settlement-evidence.v1' as const;

export type Opd01ProviderSettlementEvidenceType = 'PAYMENT_FAILURE' | 'PAYMENT_SETTLED';

export interface Opd01ProviderSettlementEvidenceV1 {
  schemaVersion: typeof OPD01_PROVIDER_SETTLEMENT_EVIDENCE_SCHEMA;
  evidenceType: Opd01ProviderSettlementEvidenceType;
  retryAuthority: typeof STRIPE_DUNNING_RETRY_AUTHORITY;
  stripeWebhookType: string;
  stripeInvoiceId: string | null;
  stripePaymentIntentId: string | null;
  stripeSubscriptionId: string | null;
  stripeCustomerId: string | null;
  invoiceAttemptCount: number | null;
  nextPaymentAttemptAt: string | null;
  amountDueMinor: number | null;
  amountPaidMinor: number | null;
  currency: string | null;
  invoiceStatus: string | null;
  paymentIntentStatus: string | null;
  lastPaymentErrorCode: string | null;
  lastPaymentErrorMessage: string | null;
  /** True when Stripe will retry collection (Smart Retry / scheduled attempt). */
  providerRetryScheduled: boolean;
  observedAt: string;
}

function readStripeObjectId(
  value: string | { id?: string } | null | undefined,
): string | null {
  if (typeof value === 'string') return value;
  return value?.id ?? null;
}

function toIsoFromUnixSeconds(value: number | null | undefined): string | null {
  if (value == null || !Number.isFinite(value)) return null;
  return new Date(value * 1000).toISOString();
}

function extractLastPaymentError(
  invoice: Stripe.Invoice,
): { code: string | null; message: string | null } {
  const fromInvoice = (invoice as Stripe.Invoice & { last_payment_error?: Stripe.PaymentIntent.LastPaymentError })
    .last_payment_error;
  if (fromInvoice) {
    return {
      code: fromInvoice.code ?? fromInvoice.decline_code ?? null,
      message: fromInvoice.message ?? null,
    };
  }
  return { code: null, message: null };
}

export function buildPaymentFailureEvidenceFromInvoice(
  invoice: Stripe.Invoice,
  event: Stripe.Event,
): Opd01ProviderSettlementEvidenceV1 {
  const attemptCount =
    typeof invoice.attempt_count === 'number' ? invoice.attempt_count : null;
  const nextPaymentAttemptAt = toIsoFromUnixSeconds(invoice.next_payment_attempt ?? null);
  const { code, message } = extractLastPaymentError(invoice);

  return {
    schemaVersion: OPD01_PROVIDER_SETTLEMENT_EVIDENCE_SCHEMA,
    evidenceType: 'PAYMENT_FAILURE',
    retryAuthority: STRIPE_DUNNING_RETRY_AUTHORITY,
    stripeWebhookType: event.type,
    stripeInvoiceId: invoice.id ?? null,
    stripePaymentIntentId: readStripeObjectId(invoice.payment_intent),
    stripeSubscriptionId: resolveStripeInvoiceSubscriptionId(invoice),
    stripeCustomerId: readStripeObjectId(invoice.customer),
    invoiceAttemptCount: attemptCount,
    nextPaymentAttemptAt,
    amountDueMinor: typeof invoice.amount_due === 'number' ? invoice.amount_due : null,
    amountPaidMinor: typeof invoice.amount_paid === 'number' ? invoice.amount_paid : null,
    currency: invoice.currency ?? null,
    invoiceStatus: invoice.status ?? null,
    paymentIntentStatus: null,
    lastPaymentErrorCode: code,
    lastPaymentErrorMessage: message,
    providerRetryScheduled: nextPaymentAttemptAt != null,
    observedAt: new Date(event.created * 1000).toISOString(),
  };
}

export function buildPaymentFailureEvidenceFromPaymentIntent(
  paymentIntent: Stripe.PaymentIntent,
  event: Stripe.Event,
): Opd01ProviderSettlementEvidenceV1 {
  const lastError = paymentIntent.last_payment_error;
  return {
    schemaVersion: OPD01_PROVIDER_SETTLEMENT_EVIDENCE_SCHEMA,
    evidenceType: 'PAYMENT_FAILURE',
    retryAuthority: STRIPE_DUNNING_RETRY_AUTHORITY,
    stripeWebhookType: event.type,
    stripeInvoiceId: readStripeObjectId(paymentIntent.invoice),
    stripePaymentIntentId: paymentIntent.id ?? null,
    stripeSubscriptionId: null,
    stripeCustomerId: readStripeObjectId(paymentIntent.customer),
    invoiceAttemptCount: null,
    nextPaymentAttemptAt: null,
    amountDueMinor: typeof paymentIntent.amount === 'number' ? paymentIntent.amount : null,
    amountPaidMinor: null,
    currency: paymentIntent.currency ?? null,
    invoiceStatus: null,
    paymentIntentStatus: paymentIntent.status ?? null,
    lastPaymentErrorCode: lastError?.code ?? lastError?.decline_code ?? null,
    lastPaymentErrorMessage: lastError?.message ?? null,
    providerRetryScheduled: false,
    observedAt: new Date(event.created * 1000).toISOString(),
  };
}

export function buildPaymentSettlementEvidenceFromInvoice(
  invoice: Stripe.Invoice,
  event: Stripe.Event,
): Opd01ProviderSettlementEvidenceV1 {
  return {
    schemaVersion: OPD01_PROVIDER_SETTLEMENT_EVIDENCE_SCHEMA,
    evidenceType: 'PAYMENT_SETTLED',
    retryAuthority: STRIPE_DUNNING_RETRY_AUTHORITY,
    stripeWebhookType: event.type,
    stripeInvoiceId: invoice.id ?? null,
    stripePaymentIntentId: readStripeObjectId(invoice.payment_intent),
    stripeSubscriptionId: resolveStripeInvoiceSubscriptionId(invoice),
    stripeCustomerId: readStripeObjectId(invoice.customer),
    invoiceAttemptCount:
      typeof invoice.attempt_count === 'number' ? invoice.attempt_count : null,
    nextPaymentAttemptAt: null,
    amountDueMinor: typeof invoice.amount_due === 'number' ? invoice.amount_due : null,
    amountPaidMinor: typeof invoice.amount_paid === 'number' ? invoice.amount_paid : null,
    currency: invoice.currency ?? null,
    invoiceStatus: invoice.status ?? null,
    paymentIntentStatus: null,
    lastPaymentErrorCode: null,
    lastPaymentErrorMessage: null,
    providerRetryScheduled: false,
    observedAt: new Date(event.created * 1000).toISOString(),
  };
}

function resolveOpd01LifecycleCommandName(
  evidenceType: Opd01ProviderSettlementEvidenceType,
): 'MarkPastDue' | 'ClearPastDue' {
  return evidenceType === 'PAYMENT_SETTLED' ? 'ClearPastDue' : 'MarkPastDue';
}

/**
 * OPD-01 ingress: provider facts + evidence via SUB lifecycle commands (SUB-P2-PR-020 on main).
 * `MarkPastDue` / `ClearPastDue` drive GraceStateService; STI does not suspend product access locally.
 */
export function buildOpd01ProviderSettlementEvidenceCommand(input: {
  organizationId: string;
  billingSubscriptionId: string;
  stripeSubscriptionId: string | null;
  stripeEvent: Stripe.Event;
  evidence: Opd01ProviderSettlementEvidenceV1;
}): CbeLifecycleCommandV1 {
  const command: CbeLifecycleCommandV1 = {
    schemaVersion: 'cbe.lifecycle-command.v1',
    commandName: resolveOpd01LifecycleCommandName(input.evidence.evidenceType),
    idempotencyKey: buildBillingOutboxIdempotencyKey([
      'stripe-opd01-provider-evidence',
      input.stripeEvent.id,
      input.stripeEvent.type,
      input.billingSubscriptionId,
      input.evidence.evidenceType,
    ]),
    correlationId: input.stripeEvent.id,
    stripeEventId: input.stripeEvent.id,
    organizationId: input.organizationId,
    billingSubscriptionId: input.billingSubscriptionId,
    stripeSubscriptionId: input.stripeSubscriptionId ?? undefined,
    eventOrigin: 'WEBHOOK',
    requestedAt: new Date(input.stripeEvent.created * 1000).toISOString(),
    payload: {
      opd01ProviderSettlementEvidence: input.evidence,
    },
    providerFinancialFacts: {
      ...input.evidence,
      opd01Ingress: true,
    },
  };

  if (!validateCbePayload('lifecycleCommand', command)) {
    throw new Error('Invalid OPD-01 provider settlement evidence lifecycle command shape');
  }

  return command;
}