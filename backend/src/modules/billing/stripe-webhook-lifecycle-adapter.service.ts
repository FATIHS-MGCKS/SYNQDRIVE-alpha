import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type Stripe from 'stripe';
import type { CbeLifecycleCommandResultV1 } from './contracts/cbe';
import {
  buildStripeWebhookLifecycleCommand,
  resolveBillingSubscriptionIdFromStripeSubscription,
} from './domain/stripe-webhook-lifecycle';
import {
  buildOpd01ProviderSettlementEvidenceCommand,
  type Opd01ProviderSettlementEvidenceV1,
} from './domain/stripe-opd01-provider-evidence';
import { StripeBillingService } from './stripe-billing.service';
import { SubscriptionLifecycleService } from './subscription-lifecycle.service';

export type StripeWebhookLifecycleApplyOutcome =
  | { path: 'legacy' }
  | { path: 'lifecycle'; result: CbeLifecycleCommandResultV1 }
  | { path: 'unresolved'; message: string };

export type StripeOpd01EvidenceEmitOutcome =
  | { path: 'legacy' }
  | { path: 'lifecycle'; result: CbeLifecycleCommandResultV1 }
  | { path: 'unresolved'; message: string }
  | { path: 'skipped'; reason: string };

@Injectable()
export class StripeWebhookLifecycleAdapterService {
  private readonly logger = new Logger(StripeWebhookLifecycleAdapterService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly lifecycle: SubscriptionLifecycleService,
    private readonly stripeBilling: StripeBillingService,
  ) {}

  isEnabled(): boolean {
    return this.configService.get<boolean>('stripe.webhookLifecycleAdapterEnabled') === true;
  }

  isOpd01EvidenceEnabled(): boolean {
    if (!this.isEnabled()) return false;
    return this.configService.get<boolean>('stripe.opd01ProviderEvidenceEnabled') !== false;
  }

  async applyStripeSubscriptionFromWebhook(input: {
    organizationId: string;
    subscription: Stripe.Subscription;
    event: Stripe.Event;
  }): Promise<StripeWebhookLifecycleApplyOutcome> {
    if (!this.isEnabled()) {
      return { path: 'legacy' };
    }

    const billingSubscriptionId = await this.resolveLocalSubscriptionId(
      input.organizationId,
      input.subscription,
    );
    if (!billingSubscriptionId) {
      return {
        path: 'unresolved',
        message: `No local billing subscription for Stripe subscription ${input.subscription.id}`,
      };
    }

    const command = buildStripeWebhookLifecycleCommand({
      organizationId: input.organizationId,
      billingSubscriptionId,
      stripeSubscription: input.subscription,
      stripeEvent: input.event,
    });

    const result = await this.lifecycle.ingestLifecycleCommand(command);
    this.logger.log(
      `Webhook lifecycle command ${command.commandName} → ${result.status}` +
        (result.rejectCode ? ` (${result.rejectCode})` : '') +
        ` org=${input.organizationId} sub=${billingSubscriptionId}`,
    );

    return { path: 'lifecycle', result };
  }

  async emitOpd01ProviderSettlementEvidence(input: {
    organizationId: string;
    stripeSubscriptionId: string | null;
    stripeEvent: Stripe.Event;
    evidence: Opd01ProviderSettlementEvidenceV1;
  }): Promise<StripeOpd01EvidenceEmitOutcome> {
    if (!this.isOpd01EvidenceEnabled()) {
      return { path: 'legacy' };
    }

    if (!input.stripeSubscriptionId) {
      return {
        path: 'skipped',
        reason: 'No Stripe subscription on provider settlement evidence',
      };
    }

    const billingSubscriptionId = await this.resolveBillingSubscriptionIdForStripeSubscription(
      input.organizationId,
      input.stripeSubscriptionId,
    );
    if (!billingSubscriptionId) {
      return {
        path: 'unresolved',
        message: `No local billing subscription for Stripe subscription ${input.stripeSubscriptionId}`,
      };
    }

    const command = buildOpd01ProviderSettlementEvidenceCommand({
      organizationId: input.organizationId,
      billingSubscriptionId,
      stripeSubscriptionId: input.stripeSubscriptionId,
      stripeEvent: input.stripeEvent,
      evidence: input.evidence,
    });

    const result = await this.lifecycle.ingestLifecycleCommand(command);
    this.logger.log(
      `OPD-01 provider evidence ${input.evidence.evidenceType} → ${result.status}` +
        (result.rejectCode ? ` (${result.rejectCode})` : '') +
        ` org=${input.organizationId} sub=${billingSubscriptionId} retryAuthority=${input.evidence.retryAuthority}`,
    );

    return { path: 'lifecycle', result };
  }

  private async resolveBillingSubscriptionIdForStripeSubscription(
    organizationId: string,
    stripeSubscriptionId: string,
  ): Promise<string | null> {
    const mapped = await this.stripeBilling.findBillingSubscriptionByStripeSubscriptionId(
      stripeSubscriptionId,
      organizationId,
    );
    return mapped?.id ?? null;
  }

  private async resolveLocalSubscriptionId(
    organizationId: string,
    subscription: Stripe.Subscription,
  ): Promise<string | null> {
    const fromMetadata = resolveBillingSubscriptionIdFromStripeSubscription(subscription);
    if (fromMetadata) {
      const row = await this.stripeBilling.findBillingSubscriptionByIdAndOrganization(
        fromMetadata,
        organizationId,
      );
      if (row) return row.id;
    }

    const mapped = await this.stripeBilling.findBillingSubscriptionByStripeSubscriptionId(
      subscription.id,
      organizationId,
    );
    return mapped?.id ?? null;
  }
}