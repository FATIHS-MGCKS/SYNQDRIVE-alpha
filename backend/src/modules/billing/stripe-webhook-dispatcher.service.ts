import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import { PrismaService } from '@shared/database/prisma.service';
import { getStripeClient } from './stripe-client.util';
import { StripeBillingService } from './stripe-billing.service';
import { StripeInvoiceMirrorService } from './stripe-invoice-mirror.service';
import { StripeBillingAdapter } from './adapters/stripe-billing.adapter';
import { StripePaymentMethodService } from './stripe-payment-method.service';
import { StripePaymentLedgerService } from './stripe-payment-ledger.service';
import { BillingDomainEventOutboxService } from './billing-domain-event-outbox.service';
import { BillingDomainEventType } from './domain/billing-domain.events';
import { buildBillingOutboxIdempotencyKey } from './domain/billing-outbox';
import {
  requiresOrganizationMapping,
  StripeWebhookDispatchResult,
} from './domain/stripe-webhook-matrix';
import { buildSafeStripeWebhookPayload } from './stripe-webhook.util';
import { StripeWebhookLifecycleAdapterService } from './stripe-webhook-lifecycle-adapter.service';
import { buildStripeSubscriptionDisplayContract } from './domain/mappers/stripe-subscription-status.mapper';
import { resolveSubscriptionChangedOutboxAggregateId } from './domain/billing-outbox';
import { resolveStripeInvoiceSubscriptionId } from './domain/stripe-invoice-mirror';
import {
  buildPaymentFailureEvidenceFromInvoice,
  buildPaymentFailureEvidenceFromPaymentIntent,
  buildPaymentSettlementEvidenceFromInvoice,
} from './domain/stripe-opd01-provider-evidence';

export interface StripeWebhookDispatchContext {
  event: Stripe.Event;
  organizationId: string | null;
}

@Injectable()
export class StripeWebhookDispatcherService {
  private readonly logger = new Logger(StripeWebhookDispatcherService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly stripeBilling: StripeBillingService,
    private readonly stripeAdapter: StripeBillingAdapter,
    private readonly invoiceMirror: StripeInvoiceMirrorService,
    private readonly paymentMethods: StripePaymentMethodService,
    private readonly paymentLedger: StripePaymentLedgerService,
    private readonly outbox: BillingDomainEventOutboxService,
    private readonly webhookLifecycleAdapter: StripeWebhookLifecycleAdapterService,
  ) {}

  async dispatch(context: StripeWebhookDispatchContext): Promise<StripeWebhookDispatchResult> {
    const { event } = context;
    let organizationId = context.organizationId;

    if (!organizationId) {
      organizationId = await this.resolveOrganizationId(event);
    }

    if (!organizationId && requiresOrganizationMapping(event.type)) {
      await this.recordUnresolvedMapping(event);
      return {
        outcome: 'unresolved_mapping',
        organizationId: null,
        message: `No organization mapping for ${event.type}`,
      };
    }

    switch (event.type) {
      case 'customer.updated':
        await this.handleCustomerUpdated(event.data.object as Stripe.Customer, organizationId!);
        return { outcome: 'processed', organizationId };
      case 'payment_method.attached':
        await this.paymentMethods.syncPaymentMethods(organizationId!);
        return { outcome: 'processed', organizationId };
      case 'payment_method.detached':
        await this.paymentMethods.handlePaymentMethodDetached(
          event.data.object as Stripe.PaymentMethod,
        );
        return { outcome: 'processed', organizationId };
      case 'payment_method.updated':
      case 'payment_method.automatically_updated':
        await this.paymentMethods.handlePaymentMethodUpdated(
          event.data.object as Stripe.PaymentMethod,
        );
        return { outcome: 'processed', organizationId };
      case 'setup_intent.succeeded':
        await this.paymentMethods.handleSetupIntentSucceeded(
          event.data.object as Stripe.SetupIntent,
        );
        return { outcome: 'processed', organizationId };
      case 'setup_intent.setup_failed':
        await this.paymentMethods.handleSetupIntentFailed(event.data.object as Stripe.SetupIntent);
        return { outcome: 'processed', organizationId };
      case 'customer.subscription.trial_will_end':
        return this.handleTrialWillEndEvent(
          event.data.object as Stripe.Subscription,
          organizationId!,
          event,
        );
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted':
        return this.handleSubscriptionEvent(
          event.data.object as Stripe.Subscription,
          organizationId!,
          event,
        );
      case 'invoice.created':
      case 'invoice.finalized':
      case 'invoice.updated':
      case 'invoice.paid':
      case 'invoice.payment_failed':
      case 'invoice.voided':
      case 'invoice.marked_uncollectible':
        return this.handleInvoiceEvent(event.data.object as Stripe.Invoice, organizationId!, event);
      case 'payment_intent.succeeded':
      case 'payment_intent.payment_failed':
        return this.handlePaymentIntentEvent(
          event.data.object as Stripe.PaymentIntent,
          organizationId!,
          event,
        );
      case 'charge.refunded':
        return this.handleChargeRefunded(event.data.object as Stripe.Charge, organizationId!, event);
      case 'credit_note.created':
        return this.handleCreditNoteEvent(
          event.data.object as Stripe.CreditNote,
          organizationId!,
          event,
        );
      case 'charge.dispute.created':
      case 'charge.dispute.closed':
        return this.handleDisputeEvent(event.data.object as Stripe.Dispute, organizationId!, event);
      default:
        return { outcome: 'ignored', organizationId };
    }
  }

  async resolveOrganizationId(event: Stripe.Event): Promise<string | null> {
    const object = event.data.object as unknown as Record<string, unknown>;
    const metadata =
      object && typeof object.metadata === 'object'
        ? (object.metadata as Stripe.Metadata)
        : undefined;
    const metadataOrgId = metadata?.organizationId?.trim();
    if (metadataOrgId) {
      return metadataOrgId;
    }

    const customerRef = object?.customer as string | Stripe.Customer | null | undefined;
    const customerId =
      typeof customerRef === 'string' ? customerRef : customerRef?.id ?? null;
    if (customerId) {
      const orgId = await this.stripeBilling.findOrganizationIdByStripeCustomer(customerId);
      if (orgId) return orgId;
    }

    const subscriptionRef = object?.subscription as string | Stripe.Subscription | null | undefined;
    const subscriptionId =
      typeof subscriptionRef === 'string' ? subscriptionRef : subscriptionRef?.id ?? null;
    if (subscriptionId) {
      return this.stripeBilling.findOrganizationIdByStripeSubscription(subscriptionId);
    }

    if (typeof object?.id === 'string' && object.object === 'subscription') {
      return this.stripeBilling.findOrganizationIdByStripeSubscription(object.id);
    }

    return null;
  }

  private async recordUnresolvedMapping(event: Stripe.Event): Promise<void> {
    const safePayload = buildSafeStripeWebhookPayload(event, null);
    this.logger.warn(
      `Stripe webhook ${event.id} (${event.type}) has no organization mapping`,
    );

    await this.prisma.$transaction(async (tx) => {
      await this.outbox.enqueue(tx, {
        eventType: BillingDomainEventType.WEBHOOK_UNRESOLVED,
        aggregateType: 'StripeWebhookEvent',
        aggregateId: event.id,
        idempotencyKey: buildBillingOutboxIdempotencyKey([
          'stripe-webhook',
          event.id,
          'unresolved',
        ]),
        payload: safePayload as unknown as Record<string, unknown>,
      });
    });
  }

  private async handleCustomerUpdated(customer: Stripe.Customer, organizationId: string) {
    await this.stripeBilling.syncPaymentMethods(organizationId);
  }

  private async handleSubscriptionEvent(
    subscription: Stripe.Subscription,
    organizationId: string,
    event: Stripe.Event,
  ): Promise<StripeWebhookDispatchResult> {
    const applyOutcome = await this.webhookLifecycleAdapter.applyStripeSubscriptionFromWebhook({
      organizationId,
      subscription,
      event,
    });

    if (applyOutcome.path === 'unresolved') {
      this.logger.warn(applyOutcome.message);
      return {
        outcome: 'unresolved_mapping',
        organizationId,
        message: applyOutcome.message,
      };
    }

    if (applyOutcome.path === 'legacy') {
      await this.stripeAdapter.applyStripeSubscription(organizationId, subscription);
    }

    await this.stripeAdapter.syncPaymentMethods(organizationId);

    const billingSubscriptionId = await this.resolveBillingSubscriptionIdForOutbox(
      organizationId,
      subscription,
    );

    const subscriptionEventType =
      event.type === 'customer.subscription.created'
        ? BillingDomainEventType.SUBSCRIPTION_CREATED
        : event.type === 'customer.subscription.deleted'
          ? BillingDomainEventType.SUBSCRIPTION_CANCELLED
          : subscription.cancel_at_period_end
            ? BillingDomainEventType.SUBSCRIPTION_CANCEL_SCHEDULED
            : BillingDomainEventType.SUBSCRIPTION_CHANGED;

    const display = buildStripeSubscriptionDisplayContract(subscription.status, {
      cancelAtPeriodEnd: subscription.cancel_at_period_end ?? false,
    });

    const aggregateId = billingSubscriptionId
      ? resolveSubscriptionChangedOutboxAggregateId({
          billingSubscriptionId,
          legacyStripeSubscriptionId: subscription.id,
        })
      : subscription.id;

    await this.prisma.$transaction(async (tx) => {
      await this.outbox.enqueue(tx, {
        eventType: subscriptionEventType,
        aggregateType: 'BillingSubscription',
        aggregateId,
        organizationId,
        idempotencyKey: buildBillingOutboxIdempotencyKey([
          'stripe-webhook',
          event.id,
          'subscription',
          subscription.id,
        ]),
        payload: {
          organizationId,
          billingSubscriptionId: billingSubscriptionId ?? undefined,
          subscriptionId: billingSubscriptionId ?? undefined,
          stripeSubscriptionId: subscription.id,
          stripeStatus: subscription.status,
          domainStatus: display.domainStatus,
          displayState: display.displayState,
          source: event.type,
          eventOrigin: 'WEBHOOK',
          skipOutboundSync: true,
        },
      });
    });

    return { outcome: 'processed', organizationId };
  }

  private async resolveBillingSubscriptionIdForOutbox(
    organizationId: string,
    subscription: Stripe.Subscription,
  ): Promise<string | null> {
    const mapped = await this.stripeBilling.findBillingSubscriptionByStripeSubscriptionId(
      subscription.id,
      organizationId,
    );
    return mapped?.id ?? null;
  }

  private async applySubscriptionPayloadFromWebhook(
    organizationId: string,
    subscription: Stripe.Subscription,
    event: Stripe.Event,
  ): Promise<void> {
    const outcome = await this.webhookLifecycleAdapter.applyStripeSubscriptionFromWebhook({
      organizationId,
      subscription,
      event,
    });
    if (outcome.path === 'legacy') {
      await this.stripeAdapter.applyStripeSubscription(organizationId, subscription);
    }
  }

  private async handleTrialWillEndEvent(
    subscription: Stripe.Subscription,
    organizationId: string,
    event: Stripe.Event,
  ): Promise<StripeWebhookDispatchResult> {
    await this.prisma.$transaction(async (tx) => {
      await this.outbox.enqueue(tx, {
        eventType: BillingDomainEventType.TRIAL_ENDING,
        aggregateType: 'BillingSubscription',
        aggregateId: subscription.id,
        organizationId,
        idempotencyKey: buildBillingOutboxIdempotencyKey([
          'stripe-webhook',
          event.id,
          'trial-ending',
          subscription.id,
        ]),
        payload: {
          organizationId,
          stripeSubscriptionId: subscription.id,
          trialEnd: subscription.trial_end ?? null,
          source: event.type,
        },
      });
    });

    return { outcome: 'processed', organizationId };
  }

  private async handleInvoiceEvent(
    invoice: Stripe.Invoice,
    organizationId: string,
    event: Stripe.Event,
  ): Promise<StripeWebhookDispatchResult> {
    const localInvoiceId = await this.invoiceMirror.mirrorStripeInvoice(invoice);

    const subscriptionId = resolveStripeInvoiceSubscriptionId(invoice);
    if (subscriptionId) {
      const stripe = getStripeClient(this.configService.get<string>('stripe.secretKey'));
      if (stripe) {
        const sub = await stripe.subscriptions.retrieve(subscriptionId);
        await this.applySubscriptionPayloadFromWebhook(organizationId, sub, event);
      }
    }

    await this.stripeAdapter.syncPaymentMethods(organizationId);

    if (localInvoiceId) {
      const invoiceEventType =
        event.type === 'invoice.finalized'
          ? BillingDomainEventType.INVOICE_FINALIZED
          : event.type === 'invoice.payment_failed'
            ? BillingDomainEventType.PAYMENT_FAILED
            : event.type === 'invoice.marked_uncollectible'
              ? BillingDomainEventType.INVOICE_OVERDUE
              : BillingDomainEventType.INVOICE_MIRRORED;

      await this.prisma.$transaction(async (tx) => {
        await this.outbox.enqueue(tx, {
          eventType: invoiceEventType,
          aggregateType: 'BillingInvoice',
          aggregateId: localInvoiceId,
          organizationId,
          idempotencyKey: buildBillingOutboxIdempotencyKey([
            'stripe-webhook',
            event.id,
            'invoice',
            invoice.id ?? localInvoiceId,
          ]),
          payload: {
            organizationId,
            invoiceId: localInvoiceId,
            stripeInvoiceId: invoice.id,
            status: invoice.status,
            source: event.type,
          },
        });

        if (event.type === 'invoice.payment_failed') {
          await this.outbox.enqueue(tx, {
            eventType: BillingDomainEventType.INVOICE_OVERDUE,
            aggregateType: 'BillingInvoice',
            aggregateId: localInvoiceId,
            organizationId,
            idempotencyKey: buildBillingOutboxIdempotencyKey([
              'stripe-webhook',
              event.id,
              'invoice-overdue',
              invoice.id ?? localInvoiceId,
            ]),
            payload: {
              organizationId,
              invoiceId: localInvoiceId,
              stripeInvoiceId: invoice.id,
              source: event.type,
            },
          });
        }
      });
    }

    if (event.type === 'invoice.payment_failed') {
      await this.emitOpd01EvidenceFromInvoice(invoice, organizationId, event, 'failure');
    } else if (event.type === 'invoice.paid') {
      await this.emitOpd01EvidenceFromInvoice(invoice, organizationId, event, 'settlement');
    }

    return { outcome: 'processed', organizationId };
  }

  private async handlePaymentIntentEvent(
    paymentIntent: Stripe.PaymentIntent,
    organizationId: string,
    event: Stripe.Event,
  ): Promise<StripeWebhookDispatchResult> {
    await this.paymentLedger.mirrorPaymentIntent(paymentIntent, organizationId, event.id);
    await this.stripeAdapter.syncPaymentMethods(organizationId);

    if (event.type === 'payment_intent.payment_failed') {
      let evidence = buildPaymentFailureEvidenceFromPaymentIntent(paymentIntent, event);
      let stripeSubscriptionId = evidence.stripeSubscriptionId;
      const stripeInvoiceId = evidence.stripeInvoiceId;
      if (!stripeSubscriptionId && stripeInvoiceId) {
        const stripe = getStripeClient(this.configService.get<string>('stripe.secretKey'));
        if (stripe) {
          try {
            const invoice = await stripe.invoices.retrieve(stripeInvoiceId);
            evidence = buildPaymentFailureEvidenceFromInvoice(invoice, event);
            stripeSubscriptionId = evidence.stripeSubscriptionId;
          } catch (error) {
            this.logger.warn(
              `OPD-01 evidence could not load invoice ${stripeInvoiceId} for ${event.id}: ${String(error)}`,
            );
          }
        }
      }
      await this.webhookLifecycleAdapter.emitOpd01ProviderSettlementEvidence({
        organizationId,
        stripeSubscriptionId,
        stripeEvent: event,
        evidence,
      });
    }

    return { outcome: 'processed', organizationId };
  }

  private async emitOpd01EvidenceFromInvoice(
    invoice: Stripe.Invoice,
    organizationId: string,
    event: Stripe.Event,
    kind: 'failure' | 'settlement',
  ): Promise<void> {
    const stripeSubscriptionId = resolveStripeInvoiceSubscriptionId(invoice);
    const evidence =
      kind === 'failure'
        ? buildPaymentFailureEvidenceFromInvoice(invoice, event)
        : buildPaymentSettlementEvidenceFromInvoice(invoice, event);

    const outcome = await this.webhookLifecycleAdapter.emitOpd01ProviderSettlementEvidence({
      organizationId,
      stripeSubscriptionId,
      stripeEvent: event,
      evidence,
    });

    if (outcome.path === 'unresolved') {
      this.logger.warn(`OPD-01 evidence unresolved for ${event.id}: ${outcome.message}`);
    }
  }

  private async handleChargeRefunded(
    charge: Stripe.Charge,
    organizationId: string,
    event: Stripe.Event,
  ): Promise<StripeWebhookDispatchResult> {
    await this.paymentLedger.mirrorChargeRefunded(charge, organizationId, event.id);
    await this.stripeBilling.syncPaymentMethods(organizationId);
    return { outcome: 'processed', organizationId };
  }

  private async handleCreditNoteEvent(
    creditNote: Stripe.CreditNote,
    organizationId: string,
    event: Stripe.Event,
  ): Promise<StripeWebhookDispatchResult> {
    await this.paymentLedger.mirrorCreditNote(creditNote, organizationId, event.id);
    return { outcome: 'processed', organizationId };
  }

  private async handleDisputeEvent(
    dispute: Stripe.Dispute,
    organizationId: string,
    event: Stripe.Event,
  ): Promise<StripeWebhookDispatchResult> {
    await this.paymentLedger.mirrorDispute(
      dispute,
      organizationId,
      event.id,
      event.type as 'charge.dispute.created' | 'charge.dispute.closed',
    );
    return { outcome: 'processed', organizationId };
  }
}
