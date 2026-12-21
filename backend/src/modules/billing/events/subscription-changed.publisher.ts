import { Injectable } from '@nestjs/common';
import {
  BillingDomainEventOutboxDeliveryStatus,
  BillingDomainEventOutboxStatus,
  Prisma,
} from '@prisma/client';
import { sanitizeBillingAuditPayload } from '../domain/billing-command';
import { BillingDomainEventType } from '../domain/billing-domain.events';
import {
  BILLING_OUTBOX_DEFAULT_CONSUMER_IDS,
  buildCbeSubscriptionChangedOutboxPayload,
  isBillingOutboxUuidAggregateIdEnabled,
  resolveSubscriptionChangedOutboxAggregateId,
} from '../domain/billing-outbox';
import type { CbeEventOrigin } from '../contracts/cbe';

export interface SubscriptionChangedOutboxEnqueueInput {
  organizationId: string;
  billingSubscriptionId: string;
  sequence: number;
  eventOrigin: CbeEventOrigin;
  idempotencyKey: string;
  correlationId?: string;
  commercialSnapshot?: Record<string, unknown>;
  legacyStripeSubscriptionId?: string | null;
  preferLegacyStripeAggregateId?: boolean;
  occurredAt?: Date;
  consumerIds?: string[];
}

export type SubscriptionChangedOutboxEnqueueResult =
  | { emitted: false; reason: 'feature_disabled' }
  | {
      emitted: true;
      outboxEventId: string;
      aggregateId: string;
      idempotencyKey: string;
    };

/**
 * Atomic producer for `cbe.outbox.subscription-changed.v1` rows (SUB-P2-PR-004).
 * Gated by `BILLING_OUTBOX_UUID_AGGREGATE_ID` — default off until SF1 cutover wiring lands.
 */
@Injectable()
export class SubscriptionChangedOutboxPublisher {
  isEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
    return isBillingOutboxUuidAggregateIdEnabled(env);
  }

  async enqueueInTransaction(
    tx: Prisma.TransactionClient,
    input: SubscriptionChangedOutboxEnqueueInput,
  ): Promise<SubscriptionChangedOutboxEnqueueResult> {
    if (!this.isEnabled()) {
      return { emitted: false, reason: 'feature_disabled' };
    }

    const aggregateId = resolveSubscriptionChangedOutboxAggregateId({
      billingSubscriptionId: input.billingSubscriptionId,
      legacyStripeSubscriptionId: input.legacyStripeSubscriptionId,
      preferLegacyStripeAggregateId: input.preferLegacyStripeAggregateId,
    });

    const cbePayload = buildCbeSubscriptionChangedOutboxPayload({
      aggregateId,
      organizationId: input.organizationId,
      billingSubscriptionId: input.billingSubscriptionId,
      eventOrigin: input.eventOrigin,
      sequence: input.sequence,
      correlationId: input.correlationId,
      idempotencyKey: input.idempotencyKey,
      commercialSnapshot: input.commercialSnapshot,
    });

    const existing = await tx.billingDomainEventOutbox.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
      include: { deliveries: true },
    });
    if (existing) {
      return {
        emitted: true,
        outboxEventId: existing.id,
        aggregateId: existing.aggregateId,
        idempotencyKey: existing.idempotencyKey,
      };
    }

    const event = await tx.billingDomainEventOutbox.create({
      data: {
        eventType: BillingDomainEventType.SUBSCRIPTION_CHANGED,
        aggregateType: 'BillingSubscription',
        aggregateId,
        organizationId: input.organizationId,
        payloadVersion: 1,
        payload: sanitizeBillingAuditPayload(
          cbePayload as unknown as Record<string, unknown>,
        ) as Prisma.InputJsonValue,
        occurredAt: input.occurredAt ?? new Date(),
        idempotencyKey: input.idempotencyKey,
        status: BillingDomainEventOutboxStatus.PENDING,
      },
    });

    const consumerIds = input.consumerIds?.length
      ? input.consumerIds
      : [...BILLING_OUTBOX_DEFAULT_CONSUMER_IDS];

    for (const consumerId of consumerIds) {
      await tx.billingDomainEventOutboxDelivery.create({
        data: {
          outboxEventId: event.id,
          consumerId,
          status: BillingDomainEventOutboxDeliveryStatus.PENDING,
        },
      });
    }

    return {
      emitted: true,
      outboxEventId: event.id,
      aggregateId,
      idempotencyKey: input.idempotencyKey,
    };
  }
}