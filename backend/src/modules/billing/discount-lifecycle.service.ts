import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import {
  DISCOUNT_REPLACEMENT_POLICY_RECORD_ID,
  DiscountStackingPolicyErrorCode,
  buildDiscountMutationIntent,
  validateDiscountStackingMutation,
  type ActiveDiscountSnapshot,
} from './discount-calculator';
import {
  BillingCommercialConditionEventType,
  BillingDiscount,
  BillingDiscountStatus,
  BillingDiscountType,
  Prisma,
} from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '@shared/database/prisma.service';
import type { CbeDiscountProjectionCommandV1 } from './contracts/cbe';
import {
  buildDiscountProjectionCommand,
  DiscountProjectionCommandPublisher,
  DiscountProjectionCommandRejectCode,
  nextDiscountProjectionRevision,
  type DiscountProjectionCommandEmitResult,
} from './domain/discount-projection-command';
import {
  discountPercentOffFromBps,
  isDiscountLifecyclePersistedEnabled,
  verifyDiscountProjectionOutboxIdempotencyReplay,
} from './discount-lifecycle.pure';

export const DiscountLifecycleErrorCode = {
  SUBSCRIPTION_ITEM_SCOPE_VIOLATION: 'SUBSCRIPTION_ITEM_SCOPE_VIOLATION',
  ...DiscountStackingPolicyErrorCode,
} as const;

export type DiscountLifecycleOperation = 'CREATE_COUPON' | 'UPDATE' | 'EXPIRE';

export interface DiscountLifecycleActor {
  actorUserId?: string | null;
  idempotencyKey?: string;
}

@Injectable()
export class DiscountLifecycleService {
  private readonly logger = new Logger(DiscountLifecycleService.name);
  private readonly projectionPublisher = new DiscountProjectionCommandPublisher();

  constructor(private readonly prisma: PrismaService) {}

  isPersistedLifecycleEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
    return isDiscountLifecyclePersistedEnabled(env);
  }

  async assertSubscriptionItemInScope(
    tx: Prisma.TransactionClient,
    subscriptionId: string,
    subscriptionItemId?: string | null,
  ): Promise<void> {
    if (!subscriptionItemId) {
      return;
    }
    const item = await tx.billingSubscriptionItem.findFirst({
      where: { id: subscriptionItemId, subscriptionId },
      select: { id: true },
    });
    if (!item) {
      throw new BadRequestException({
        code: DiscountLifecycleErrorCode.SUBSCRIPTION_ITEM_SCOPE_VIOLATION,
        message: DiscountLifecycleErrorCode.SUBSCRIPTION_ITEM_SCOPE_VIOLATION,
      });
    }
  }

  async hasPersistedCommercialChargeBlock(
    tx: Prisma.TransactionClient,
    organizationId: string,
  ): Promise<boolean> {
    const row = await tx.billingDiscount.findFirst({
      where: {
        commercialBlockActive: true,
        subscription: { organizationId },
      },
      select: { id: true },
    });
    return row != null;
  }

  async listCommercialConditionHistory(
    organizationId: string,
    billingDiscountId?: string,
    limit = 50,
  ) {
    return this.prisma.billingCommercialConditionHistory.findMany({
      where: {
        organizationId,
        ...(billingDiscountId ? { billingDiscountId } : {}),
      },
      orderBy: { occurredAt: 'desc' },
      take: limit,
    });
  }

  async getDiscountLifecycleState(organizationId: string, discountId: string) {
    return this.prisma.billingDiscount.findFirst({
      where: {
        id: discountId,
        subscription: { organizationId },
      },
    });
  }

  async loadActiveDiscountSnapshots(
    tx: Prisma.TransactionClient,
    subscriptionId: string,
  ): Promise<ActiveDiscountSnapshot[]> {
    return tx.billingDiscount.findMany({
      where: {
        subscriptionId,
        status: BillingDiscountStatus.ACTIVE,
      },
      select: { id: true, status: true, subscriptionItemId: true },
    });
  }

  /**
   * Shared command-layer stacking gate (SUB-P2-PR-031) for lifecycle and legacy Master add paths.
   */
  async enforceStackingPolicyBeforeDiscountCreate(
    tx: Prisma.TransactionClient,
    input: {
      organizationId: string;
      subscription: { id: string; organizationId: string };
      actor: DiscountLifecycleActor;
      subscriptionItemId?: string | null;
      replacesDiscountId?: string | null;
    },
  ): Promise<void> {
    const existingActive = await this.loadActiveDiscountSnapshots(tx, input.subscription.id);
    const stacking = validateDiscountStackingMutation({
      intent: buildDiscountMutationIntent(input.replacesDiscountId),
      existingActive,
      scope: { subscriptionItemId: input.subscriptionItemId ?? null },
    });
    if (!stacking.ok) {
      throw new BadRequestException({
        code: stacking.code,
        message: stacking.code,
      });
    }

    for (const priorId of stacking.invalidatedDiscountIds) {
      const existingRow = await tx.billingDiscount.findFirst({
        where: { id: priorId, subscriptionId: input.subscription.id },
      });
      if (!existingRow) {
        throw new BadRequestException({
          code: DiscountStackingPolicyErrorCode.REPLACEMENT_TARGET_INVALID,
          message: DiscountStackingPolicyErrorCode.REPLACEMENT_TARGET_INVALID,
        });
      }
      await this.expireDiscountInTransaction(tx, {
        organizationId: input.organizationId,
        subscription: input.subscription,
        actor: input.actor,
        existing: existingRow,
        reason: `replaced:${DISCOUNT_REPLACEMENT_POLICY_RECORD_ID}`,
      });
    }
  }

  async createDiscountInTransaction(
    tx: Prisma.TransactionClient,
    input: {
      organizationId: string;
      subscription: { id: string; organizationId: string };
      actor: DiscountLifecycleActor;
      discountType: BillingDiscountType;
      percentBps?: number;
      fixedAmountCents?: number;
      currency?: string;
      validFrom: Date;
      validTo?: Date;
      reason?: string;
      subscriptionItemId?: string;
      failSafeBlockCharges?: boolean;
      replacesDiscountId?: string;
    },
  ): Promise<{ discount: BillingDiscount }> {
    await this.assertSubscriptionItemInScope(tx, input.subscription.id, input.subscriptionItemId);
    await this.enforceStackingPolicyBeforeDiscountCreate(tx, {
      organizationId: input.organizationId,
      subscription: input.subscription,
      actor: input.actor,
      subscriptionItemId: input.subscriptionItemId,
      replacesDiscountId: input.replacesDiscountId,
    });

    const discount = await tx.billingDiscount.create({
      data: {
        subscriptionId: input.subscription.id,
        subscriptionItemId: input.subscriptionItemId ?? null,
        discountType: input.discountType,
        percentBps:
          input.discountType === BillingDiscountType.PERCENTAGE ? input.percentBps : null,
        fixedAmountCents:
          input.discountType === BillingDiscountType.FIXED_AMOUNT
            ? input.fixedAmountCents
            : null,
        currency:
          input.discountType === BillingDiscountType.FIXED_AMOUNT
            ? input.currency ?? 'EUR'
            : null,
        validFrom: input.validFrom,
        validTo: input.validTo ?? null,
        reason: input.reason ?? null,
        status: BillingDiscountStatus.ACTIVE,
        failSafeBlockCharges: input.failSafeBlockCharges ?? true,
        createdByUserId: input.actor.actorUserId ?? null,
      },
    });

    await this.appendHistory(tx, {
      organizationId: input.organizationId,
      billingSubscriptionId: input.subscription.id,
      billingDiscountId: discount.id,
      eventType: BillingCommercialConditionEventType.DISCOUNT_CREATED,
      actorUserId: input.actor.actorUserId,
      payload: { discountId: discount.id, status: discount.status },
    });

    await this.emitLifecycleProjection(tx, {
      organizationId: input.organizationId,
      subscription: input.subscription,
      discount,
      operation: 'CREATE_COUPON',
      actor: input.actor,
    });

    const reloaded = await tx.billingDiscount.findUniqueOrThrow({ where: { id: discount.id } });
    return { discount: reloaded };
  }

  async updateDiscountInTransaction(
    tx: Prisma.TransactionClient,
    input: {
      organizationId: string;
      subscription: { id: string; organizationId: string };
      actor: DiscountLifecycleActor;
      existing: BillingDiscount;
      patch: { percentBps?: number; fixedAmountCents?: number; validTo?: Date; reason?: string };
    },
  ): Promise<{ discount: BillingDiscount }> {
    const updated = await tx.billingDiscount.update({
      where: { id: input.existing.id },
      data: {
        percentBps: input.patch.percentBps ?? undefined,
        fixedAmountCents: input.patch.fixedAmountCents ?? undefined,
        validTo: input.patch.validTo ?? undefined,
        reason: input.patch.reason ?? undefined,
      },
    });

    await this.appendHistory(tx, {
      organizationId: input.organizationId,
      billingSubscriptionId: input.subscription.id,
      billingDiscountId: updated.id,
      eventType: BillingCommercialConditionEventType.DISCOUNT_UPDATED,
      actorUserId: input.actor.actorUserId,
      payload: { discountId: updated.id, patch: input.patch },
    });

    await this.emitLifecycleProjection(tx, {
      organizationId: input.organizationId,
      subscription: input.subscription,
      discount: updated,
      operation: 'UPDATE',
      actor: input.actor,
    });

    const reloaded = await tx.billingDiscount.findUniqueOrThrow({ where: { id: updated.id } });
    return { discount: reloaded };
  }

  async expireDiscountInTransaction(
    tx: Prisma.TransactionClient,
    input: {
      organizationId: string;
      subscription: { id: string; organizationId: string };
      actor: DiscountLifecycleActor;
      existing: BillingDiscount;
      validTo?: Date;
      reason?: string;
    },
  ): Promise<{ discount: BillingDiscount }> {
    const expiredAt = input.validTo ?? new Date();
    const updated = await tx.billingDiscount.update({
      where: { id: input.existing.id },
      data: {
        validTo: expiredAt,
        expiredAt,
        status: BillingDiscountStatus.EXPIRED,
        reason: input.reason ?? input.existing.reason,
      },
    });

    await this.appendHistory(tx, {
      organizationId: input.organizationId,
      billingSubscriptionId: input.subscription.id,
      billingDiscountId: updated.id,
      eventType: BillingCommercialConditionEventType.DISCOUNT_EXPIRED,
      actorUserId: input.actor.actorUserId,
      payload: { discountId: updated.id, expiredAt: expiredAt.toISOString() },
    });

    await this.emitLifecycleProjection(tx, {
      organizationId: input.organizationId,
      subscription: input.subscription,
      discount: updated,
      operation: 'EXPIRE',
      actor: input.actor,
    });

    const reloaded = await tx.billingDiscount.findUniqueOrThrow({
      where: { id: updated.id },
    });
    return { discount: reloaded };
  }

  async applyProjectionFailureCommercialBlock(
    tx: Prisma.TransactionClient,
    input: {
      organizationId: string;
      subscriptionId: string;
      discount: BillingDiscount;
      actorUserId?: string | null;
      reason: string;
    },
  ): Promise<BillingDiscount> {
    if (!input.discount.failSafeBlockCharges) {
      return input.discount;
    }
    const updated = await tx.billingDiscount.update({
      where: { id: input.discount.id },
      data: {
        commercialBlockActive: true,
        commercialBlockReason: input.reason,
      },
    });
    await this.appendHistory(tx, {
      organizationId: input.organizationId,
      billingSubscriptionId: input.subscriptionId,
      billingDiscountId: updated.id,
      eventType: BillingCommercialConditionEventType.COMMERCIAL_BLOCK_ARMED,
      actorUserId: input.actorUserId,
      payload: { reason: input.reason, failSafeBlockCharges: true },
    });
    return updated;
  }

  /** IR-029-R1 / IR-029-R2: bind tenant scope from loaded subscription; verify idempotent replay. */
  async emitProjectionWithTenantBinding(
    tx: Prisma.TransactionClient,
    params: {
      command: CbeDiscountProjectionCommandV1;
      loadedOrganizationId: string;
      loadedBillingSubscriptionId: string;
      lastAcceptedRevision: number;
    },
  ): Promise<DiscountProjectionCommandEmitResult> {
    if (params.command.organizationId !== params.loadedOrganizationId) {
      return {
        emitted: false,
        reason: 'rejected',
        rejectCode: DiscountProjectionCommandRejectCode.CROSS_TENANT_SCOPE_VIOLATION,
      };
    }
    if (params.command.billingSubscriptionId !== params.loadedBillingSubscriptionId) {
      return {
        emitted: false,
        reason: 'rejected',
        rejectCode: DiscountProjectionCommandRejectCode.CROSS_TENANT_SCOPE_VIOLATION,
      };
    }

    const boundCommand: CbeDiscountProjectionCommandV1 = {
      ...params.command,
      organizationId: params.loadedOrganizationId,
      billingSubscriptionId: params.loadedBillingSubscriptionId,
    };

    const existing = await tx.billingDomainEventOutbox.findUnique({
      where: { idempotencyKey: boundCommand.idempotencyKey },
    });
    if (existing) {
      const verified = verifyDiscountProjectionOutboxIdempotencyReplay({
        existingOrganizationId: existing.organizationId ?? '',
        existingAggregateId: existing.aggregateId,
        existingPayload: existing.payload,
        expectedOrganizationId: params.loadedOrganizationId,
        expectedBillingDiscountId: boundCommand.billingDiscountId,
        expectedBillingSubscriptionId: params.loadedBillingSubscriptionId,
        incomingCommand: boundCommand,
      });
      if (!verified.ok) {
        return {
          emitted: false,
          reason: 'rejected',
          rejectCode: verified.rejectCode,
        };
      }
      return {
        emitted: true,
        outboxEventId: existing.id,
        aggregateId: existing.aggregateId,
        idempotencyKey: existing.idempotencyKey,
        acceptedRevision: boundCommand.revision,
      };
    }

    return this.projectionPublisher.emitInTransaction(tx, {
      command: boundCommand,
      lastAcceptedRevision: params.lastAcceptedRevision,
      subscriptionOrganizationId: params.loadedOrganizationId,
    });
  }

  private async emitLifecycleProjection(
    tx: Prisma.TransactionClient,
    input: {
      organizationId: string;
      subscription: { id: string; organizationId: string };
      discount: BillingDiscount;
      operation: DiscountLifecycleOperation;
      actor: DiscountLifecycleActor;
    },
  ): Promise<void> {
    if (input.subscription.organizationId !== input.organizationId) {
      this.logger.warn('Skipping projection emit: subscription org mismatch');
      return;
    }

    const revision = nextDiscountProjectionRevision(input.discount.lastProjectionRevision);
    const command = this.buildCommand({
      operation: input.operation,
      organizationId: input.organizationId,
      billingSubscriptionId: input.subscription.id,
      discount: input.discount,
      revision,
      idempotencyKey: this.buildProjectionIdempotencyKey(input.actor, input.discount.id, revision),
    });

    const emitResult = await this.emitProjectionWithTenantBinding(tx, {
      command,
      loadedOrganizationId: input.organizationId,
      loadedBillingSubscriptionId: input.subscription.id,
      lastAcceptedRevision: input.discount.lastProjectionRevision,
    });

    if (emitResult.emitted === true) {
      await this.clearCommercialBlockAfterSuccessfulProjection(tx, input, emitResult.acceptedRevision);
      await this.appendHistory(tx, {
        organizationId: input.organizationId,
        billingSubscriptionId: input.subscription.id,
        billingDiscountId: input.discount.id,
        eventType: BillingCommercialConditionEventType.PROJECTION_EMITTED,
        actorUserId: input.actor.actorUserId,
        payload: {
          outboxEventId: emitResult.outboxEventId,
          revision: emitResult.acceptedRevision,
        },
      });
      return;
    }

    if (emitResult.reason === 'rejected') {
      await this.appendHistory(tx, {
        organizationId: input.organizationId,
        billingSubscriptionId: input.subscription.id,
        billingDiscountId: input.discount.id,
        eventType: BillingCommercialConditionEventType.PROJECTION_REJECTED,
        actorUserId: input.actor.actorUserId,
        payload: { rejectCode: emitResult.rejectCode },
      });
      await this.applyProjectionFailureCommercialBlock(tx, {
        organizationId: input.organizationId,
        subscriptionId: input.subscription.id,
        discount: input.discount,
        actorUserId: input.actor.actorUserId,
        reason: `PROJECTION_REJECTED:${emitResult.rejectCode}`,
      });
      return;
    }

    if (emitResult.reason === 'commercial_block' && input.discount.failSafeBlockCharges) {
      await this.applyProjectionFailureCommercialBlock(tx, {
        organizationId: input.organizationId,
        subscriptionId: input.subscription.id,
        discount: input.discount,
        actorUserId: input.actor.actorUserId,
        reason: 'COMMERCIAL_BLOCK_GATE',
      });
    }
  }

  private async clearCommercialBlockAfterSuccessfulProjection(
    tx: Prisma.TransactionClient,
    input: {
      organizationId: string;
      subscription: { id: string };
      discount: BillingDiscount;
      actor: DiscountLifecycleActor;
    },
    acceptedRevision: number,
  ): Promise<void> {
    const hadBlock = input.discount.commercialBlockActive;
    await tx.billingDiscount.update({
      where: { id: input.discount.id },
      data: {
        lastProjectionRevision: acceptedRevision,
        commercialBlockActive: false,
        commercialBlockReason: null,
      },
    });
    if (hadBlock) {
      await this.appendHistory(tx, {
        organizationId: input.organizationId,
        billingSubscriptionId: input.subscription.id,
        billingDiscountId: input.discount.id,
        eventType: BillingCommercialConditionEventType.COMMERCIAL_BLOCK_CLEARED,
        actorUserId: input.actor.actorUserId,
        payload: { revision: acceptedRevision },
      });
    }
  }

  private buildCommand(params: {
    operation: DiscountLifecycleOperation;
    organizationId: string;
    billingSubscriptionId: string;
    discount: BillingDiscount;
    revision: number;
    idempotencyKey: string;
  }): CbeDiscountProjectionCommandV1 {
    const percentOff =
      params.discount.discountType === BillingDiscountType.PERCENTAGE
        ? discountPercentOffFromBps(params.discount.percentBps)
        : undefined;
    const amountOffMinor =
      params.discount.discountType === BillingDiscountType.FIXED_AMOUNT
        ? params.discount.fixedAmountCents ?? undefined
        : undefined;

    return buildDiscountProjectionCommand({
      operation: params.operation,
      idempotencyKey: params.idempotencyKey,
      revision: params.revision,
      billingDiscountId: params.discount.id,
      billingSubscriptionId: params.billingSubscriptionId,
      organizationId: params.organizationId,
      percentOff,
      amountOffMinor,
      currency: params.discount.currency ?? 'EUR',
      validFrom: params.discount.validFrom.toISOString(),
      validTo: params.discount.validTo?.toISOString() ?? null,
      failSafeBlockCharges: params.discount.failSafeBlockCharges,
    });
  }

  private buildProjectionIdempotencyKey(
    actor: DiscountLifecycleActor,
    discountId: string,
    revision: number,
  ): string {
    const base = actor.idempotencyKey?.trim() || `discount-projection:${discountId}`;
    return `${base}:rev:${revision}`;
  }

  private async appendHistory(
    tx: Prisma.TransactionClient,
    input: {
      organizationId: string;
      billingSubscriptionId: string;
      billingDiscountId: string | null;
      eventType: BillingCommercialConditionEventType;
      actorUserId?: string | null;
      payload: Record<string, unknown>;
      occurredAt?: Date;
    },
  ): Promise<void> {
    await tx.billingCommercialConditionHistory.create({
      data: {
        id: randomUUID(),
        organizationId: input.organizationId,
        billingSubscriptionId: input.billingSubscriptionId,
        billingDiscountId: input.billingDiscountId,
        eventType: input.eventType,
        actorUserId: input.actorUserId ?? null,
        occurredAt: input.occurredAt ?? new Date(),
        payload: input.payload as Prisma.InputJsonValue,
      },
    });
  }
}