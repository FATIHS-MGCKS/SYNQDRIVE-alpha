import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { SubscriptionLifecycleErrorCode } from './domain/subscription-lifecycle';
import { BillingDomainEventOutboxService } from './billing-domain-event-outbox.service';
import { PriceVersionAssignabilityService } from './price-version-assignability.service';
import { BillingDomainEventType } from './domain/billing-domain.events';
import {
  BILLING_OUTBOX_EMAIL_CONSUMER_ID,
} from './domain/billing-outbox';
import {
  buildSubscriptionPriceAssignmentOutboxIdempotencyKey,
} from './domain/subscription-price-assignment';

export interface AssignBillablePriceVersionInput {
  organizationId: string;
  subscriptionId: string;
  subscriptionItemId: string;
  targetPriceVersionId: string;
  priceBookId?: string | null;
  assignAt: Date;
  actorUserId?: string | null;
  previousPriceVersionId?: string | null;
}

@Injectable()
export class SubscriptionPriceAssignmentService {
  constructor(
    private readonly assignability: PriceVersionAssignabilityService,
    private readonly outbox: BillingDomainEventOutboxService,
  ) {}

  async lockSubscriptionRow(tx: Prisma.TransactionClient, subscriptionId: string): Promise<void> {
    await tx.$executeRaw`
      SELECT id FROM billing_subscriptions WHERE id = ${subscriptionId}::uuid FOR UPDATE
    `;
  }

  async lockSubscriptionItemRow(tx: Prisma.TransactionClient, itemId: string): Promise<void> {
    await tx.$executeRaw`
      SELECT id FROM billing_subscription_items WHERE id = ${itemId}::uuid FOR UPDATE
    `;
  }

  async lockPriceVersionRow(tx: Prisma.TransactionClient, priceVersionId: string): Promise<void> {
    await tx.$executeRaw`
      SELECT id FROM billing_price_versions WHERE id = ${priceVersionId}::uuid FOR KEY SHARE
    `;
  }

  async revalidateAssignable(
    tx: Prisma.TransactionClient,
    priceVersionId: string,
    context: { priceBookId?: string | null; assignAt: Date },
  ) {
    await this.lockPriceVersionRow(tx, priceVersionId);
    return this.assignability.assertPriceVersionAssignable(
      priceVersionId,
      { assignAt: context.assignAt, priceBookId: context.priceBookId },
      tx,
    );
  }

  async enqueueSubscriptionChanged(
    tx: Prisma.TransactionClient,
    input: AssignBillablePriceVersionInput & { subscriptionRevision: number },
  ): Promise<void> {
    const idempotencyKey = buildSubscriptionPriceAssignmentOutboxIdempotencyKey({
      subscriptionId: input.subscriptionId,
      subscriptionItemId: input.subscriptionItemId,
      targetPriceVersionId: input.targetPriceVersionId,
      assignAt: input.assignAt,
    });

    await this.outbox.enqueue(tx, {
      eventType: BillingDomainEventType.SUBSCRIPTION_CHANGED,
      aggregateType: 'BillingSubscription',
      aggregateId: input.subscriptionId,
      organizationId: input.organizationId,
      idempotencyKey,
      payload: {
        organizationId: input.organizationId,
        subscriptionId: input.subscriptionId,
        subscriptionItemId: input.subscriptionItemId,
        priceVersionId: input.targetPriceVersionId,
        previousPriceVersionId: input.previousPriceVersionId ?? null,
        subscriptionRevision: input.subscriptionRevision,
        actorUserId: input.actorUserId ?? null,
        assignAt: input.assignAt.toISOString(),
      },
    });
  }

  async enqueuePriceVersionScheduledAuditOnly(
    tx: Prisma.TransactionClient,
    input: {
      organizationId: string;
      subscriptionId: string;
      subscriptionItemId: string;
      targetPriceVersionId: string;
      effectiveAt: Date;
      actorUserId?: string | null;
    },
  ): Promise<void> {
    await this.outbox.enqueue(tx, {
      eventType: BillingDomainEventType.SUBSCRIPTION_PRICE_VERSION_SCHEDULED,
      aggregateType: 'BillingSubscription',
      aggregateId: input.subscriptionId,
      organizationId: input.organizationId,
      idempotencyKey: buildSubscriptionPriceAssignmentOutboxIdempotencyKey({
        subscriptionId: input.subscriptionId,
        subscriptionItemId: input.subscriptionItemId,
        targetPriceVersionId: input.targetPriceVersionId,
        assignAt: input.effectiveAt,
      }),
      consumerIds: [BILLING_OUTBOX_EMAIL_CONSUMER_ID],
      payload: {
        organizationId: input.organizationId,
        subscriptionId: input.subscriptionId,
        subscriptionItemId: input.subscriptionItemId,
        priceVersionId: input.targetPriceVersionId,
        effectiveAt: input.effectiveAt.toISOString(),
        actorUserId: input.actorUserId ?? null,
      },
    });
  }

  async persistItemAndSubscriptionPricePointers(
    tx: Prisma.TransactionClient,
    input: {
      subscriptionId: string;
      subscriptionItemId: string;
      targetPriceVersionId: string;
      priceBookId: string | null;
      expectedLockVersion?: number;
    },
  ): Promise<{ subscriptionRevision: number }> {
    await this.lockSubscriptionRow(tx, input.subscriptionId);
    await this.lockSubscriptionItemRow(tx, input.subscriptionItemId);

    await tx.billingSubscriptionItem.update({
      where: { id: input.subscriptionItemId },
      data: {
        priceVersionId: input.targetPriceVersionId,
        priceBookId: input.priceBookId,
      },
    });

    const updateResult = await tx.billingSubscription.updateMany({
      where: {
        id: input.subscriptionId,
        ...(input.expectedLockVersion != null
          ? { lockVersion: input.expectedLockVersion }
          : {}),
      },
      data: {
        priceVersionId: input.targetPriceVersionId,
        priceBookId: input.priceBookId,
        lockVersion: { increment: 1 },
      },
    });

    if (input.expectedLockVersion != null && updateResult.count === 0) {
      throw new ConflictException({
        code: SubscriptionLifecycleErrorCode.OPTIMISTIC_LOCK_FAILED,
        message: SubscriptionLifecycleErrorCode.OPTIMISTIC_LOCK_FAILED,
      });
    }

    const subscription = await tx.billingSubscription.findUniqueOrThrow({
      where: { id: input.subscriptionId },
      select: { lockVersion: true },
    });

    return { subscriptionRevision: subscription.lockVersion };
  }
}