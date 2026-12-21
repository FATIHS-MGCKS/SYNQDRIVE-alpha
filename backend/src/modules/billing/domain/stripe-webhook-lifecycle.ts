import type Stripe from 'stripe';
import { validateCbePayload, type CbeLifecycleCommandV1 } from '../contracts/cbe';
import { buildBillingOutboxIdempotencyKey } from './billing-outbox';
import {
  buildStripeSubscriptionDisplayContract,
  mapStripeSubscriptionToDomainStatus,
} from './mappers/stripe-subscription-status.mapper';
import {
  StripeSubscriptionOrchestratorMetadataKeys,
} from './stripe-subscription-orchestrator';

const LOCAL_SUBSCRIPTION_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function resolveBillingSubscriptionIdFromStripeSubscription(
  subscription: Stripe.Subscription,
): string | null {
  const fromMetadata = subscription.metadata?.[
    StripeSubscriptionOrchestratorMetadataKeys.subscriptionId
  ];
  if (typeof fromMetadata === 'string' && LOCAL_SUBSCRIPTION_UUID.test(fromMetadata)) {
    return fromMetadata;
  }
  return null;
}

export function buildStripeWebhookLifecycleCommand(input: {
  organizationId: string;
  billingSubscriptionId: string;
  stripeSubscription: Stripe.Subscription;
  stripeEvent: Stripe.Event;
}): CbeLifecycleCommandV1 {
  const cancelAtPeriodEnd = input.stripeSubscription.cancel_at_period_end ?? false;
  const display = buildStripeSubscriptionDisplayContract(input.stripeSubscription.status, {
    cancelAtPeriodEnd,
  });

  const command: CbeLifecycleCommandV1 = {
    schemaVersion: 'cbe.lifecycle-command.v1',
    commandName: 'ApplyStripeSubscriptionProjection',
    idempotencyKey: buildBillingOutboxIdempotencyKey([
      'stripe-webhook-lifecycle',
      input.stripeEvent.id,
      input.stripeEvent.type,
      input.billingSubscriptionId,
    ]),
    correlationId: input.stripeEvent.id,
    stripeEventId: input.stripeEvent.id,
    organizationId: input.organizationId,
    billingSubscriptionId: input.billingSubscriptionId,
    stripeSubscriptionId: input.stripeSubscription.id,
    eventOrigin: 'WEBHOOK',
    requestedAt: new Date(input.stripeEvent.created * 1000).toISOString(),
    providerFinancialFacts: {
      stripeSubscriptionStatus: input.stripeSubscription.status,
      stripeStatus: input.stripeSubscription.status,
      cancelAtPeriodEnd,
      cancel_at_period_end: cancelAtPeriodEnd,
      stripeCustomerId:
        typeof input.stripeSubscription.customer === 'string'
          ? input.stripeSubscription.customer
          : input.stripeSubscription.customer?.id,
      domainStatus: display.domainStatus,
      displayState: display.displayState,
      billingStatus: display.billingStatus,
      attentionRequired: display.attentionRequired,
      cancelAt: input.stripeSubscription.cancel_at
        ? new Date(input.stripeSubscription.cancel_at * 1000).toISOString()
        : null,
      trialEndAt: input.stripeSubscription.trial_end
        ? new Date(input.stripeSubscription.trial_end * 1000).toISOString()
        : null,
    },
    payload: {
      stripeWebhookType: input.stripeEvent.type,
      lockVersion: undefined,
    },
  };

  if (!validateCbePayload('lifecycleCommand', command)) {
    throw new Error('Invalid stripe webhook lifecycle command shape');
  }

  return command;
}

export function mapStripeSubscriptionWebhookToDomainStatus(
  subscription: Stripe.Subscription,
): ReturnType<typeof mapStripeSubscriptionToDomainStatus> {
  return mapStripeSubscriptionToDomainStatus(subscription.status, {
    cancelAtPeriodEnd: subscription.cancel_at_period_end ?? false,
  });
}