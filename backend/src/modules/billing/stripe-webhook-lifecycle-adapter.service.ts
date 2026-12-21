import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type Stripe from 'stripe';
import type { CbeLifecycleCommandResultV1 } from './contracts/cbe';
import {
  buildStripeWebhookLifecycleCommand,
  resolveBillingSubscriptionIdFromStripeSubscription,
} from './domain/stripe-webhook-lifecycle';
import { StripeBillingService } from './stripe-billing.service';
import { SubscriptionLifecycleService } from './subscription-lifecycle.service';

export type StripeWebhookLifecycleApplyOutcome =
  | { path: 'legacy' }
  | { path: 'lifecycle'; result: CbeLifecycleCommandResultV1 }
  | { path: 'unresolved'; message: string };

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