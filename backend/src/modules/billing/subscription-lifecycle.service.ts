import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  BillingCommandStatus,
  BillingPriceVersionStatus,
  BillingStatus,
  BillingSubscriptionItemRole,
  BillingSubscriptionItemStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import {
  acquirePgAdvisoryXactLock,
  subscriptionDraftLockKey,
} from '@shared/database/pg-advisory-lock.util';
import { BillingAuditService } from './billing-audit.service';
import { BillingDomainEventOutboxService } from './billing-domain-event-outbox.service';
import { BillingQuantityService } from './billing-quantity.service';
import { SubscriptionStatus } from './domain/billing-domain.types';
import { BillingDomainEventType } from './domain/billing-domain.events';
import {
  assertLifecycleCommandTenantScope,
  assertTransitionAllowed,
  buildLifecycleCommandResult,
  CBE_LIFECYCLE_INGEST_BILLING_COMMAND_TYPE,
  extractLifecycleCommandLockVersion,
  isStaleLifecycleCommand,
  LifecycleCommandRejectCode,
  LifecycleCommandScopeError,
  mapDomainStatusToItemStatus,
  resolveBillingLifecycleIngressMode,
  resolveSubscriptionDomainStatus,
  SubscriptionLifecycleContext,
  SubscriptionLifecycleErrorCode,
  SubscriptionLifecycleTransitionError,
} from './domain/subscription-lifecycle';
import type { CbeLifecycleCommandResultV1, CbeLifecycleCommandV1 } from './contracts/cbe';
import { validateCbePayload } from './contracts/cbe';
import { mapStripeSubscriptionToDomainStatus } from './domain/mappers/stripe-subscription-status.mapper';
import { mapSubscriptionDomainToPrismaBillingStatus } from './domain/mappers/stripe-subscription-status.mapper';
import {
  buildBillingOutboxIdempotencyKey,
  resolveSubscriptionLifecycleOutboxEvent,
} from './domain/billing-outbox';
import { buildQuantityIdempotencyKey } from './domain/billing-quantity-ledger';
import { PriceVersionAssignabilityService } from './price-version-assignability.service';
import { SubscriptionPriceAssignmentService } from './subscription-price-assignment.service';
import { SubscriptionScheduledPriceAssignmentExecutorService } from './subscription-scheduled-price-assignment.executor.service';
import {
  BillingCommandType,
  hashBillingCommandRequest,
  sanitizeBillingAuditPayload,
} from './domain/billing-command';
import { buildScheduledPriceVersionExecutionCommandKey } from './domain/subscription-price-assignment';
import { GraceStateService } from './dunning/grace-state.service';

type BaseProductKey = 'RENTAL' | 'FLEET';

export interface LifecycleActorContext {
  actorUserId?: string | null;
  lockVersion?: number;
  allowImmediateCancel?: boolean;
}

export interface CreateDraftSubscriptionInput extends LifecycleActorContext {
  organizationId: string;
  currency?: string;
}

export interface AssignBasePlanInput extends LifecycleActorContext {
  subscriptionId: string;
  priceBookId?: string | null;
}

export interface StartTrialInput extends LifecycleActorContext {
  subscriptionId: string;
  priceVersionId: string;
  trialEndAt: Date;
}

export interface ActivateSubscriptionInput extends LifecycleActorContext {
  subscriptionId: string;
  priceVersionId: string;
  priceBookId?: string | null;
}

export interface SchedulePlanChangeInput extends LifecycleActorContext {
  subscriptionId: string;
  productKey?: BaseProductKey;
  priceVersionId?: string;
  effectiveAt: Date;
}

export interface ChangeBillingAnchorInput extends LifecycleActorContext {
  subscriptionId: string;
  anchorDay: number;
}

@Injectable()
export class SubscriptionLifecycleService {
  private readonly logger = new Logger(SubscriptionLifecycleService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: BillingAuditService,
    private readonly outbox: BillingDomainEventOutboxService,
    private readonly quantityLedger: BillingQuantityService,
    private readonly priceVersionAssignability: PriceVersionAssignabilityService,
    private readonly priceAssignment: SubscriptionPriceAssignmentService,
    private readonly graceState: GraceStateService,
  ) {}

  async createDraft(input: CreateDraftSubscriptionInput) {
    const org = await this.prisma.organization.findUnique({
      where: { id: input.organizationId },
      select: { id: true },
    });
    if (!org) {
      throw new NotFoundException({
        code: SubscriptionLifecycleErrorCode.ORGANIZATION_NOT_FOUND,
        message: SubscriptionLifecycleErrorCode.ORGANIZATION_NOT_FOUND,
      });
    }

    const draftResult = await this.prisma.$transaction(async (tx) => {
      await acquirePgAdvisoryXactLock(tx, subscriptionDraftLockKey(input.organizationId));

      const existing = await tx.billingSubscription.findFirst({
        where: {
          organizationId: input.organizationId,
          status: { not: BillingStatus.CANCELLED },
          endedAt: null,
        },
        orderBy: { createdAt: 'desc' },
      });
      if (existing) {
        return { kind: 'existing' as const, subscriptionId: existing.id };
      }

      const row = await tx.billingSubscription.create({
        data: {
          organizationId: input.organizationId,
          status: BillingStatus.TRIALING,
          currency: input.currency ?? 'EUR',
          createdByUserId: input.actorUserId ?? null,
          updatedByUserId: input.actorUserId ?? null,
        },
      });

      await this.outbox.enqueue(tx, {
        eventType: BillingDomainEventType.SUBSCRIPTION_CREATED,
        aggregateType: 'BillingSubscription',
        aggregateId: row.id,
        organizationId: input.organizationId,
        idempotencyKey: buildBillingOutboxIdempotencyKey([
          'subscription-created',
          row.id,
        ]),
        payload: {
          organizationId: input.organizationId,
          subscriptionId: row.id,
          status: SubscriptionStatus.DRAFT,
        },
      });

      return { kind: 'created' as const, subscriptionId: row.id, subscription: row };
    });

    if (draftResult.kind === 'existing') {
      return this.loadContract(draftResult.subscriptionId);
    }

    await this.audit.log({
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: 'SUBSCRIPTION_DRAFT_CREATED',
      entityType: 'BillingSubscription',
      entityId: draftResult.subscriptionId,
      after: draftResult.subscription,
    });

    return this.loadContract(draftResult.subscriptionId);
  }

  async assignRental(input: AssignBasePlanInput) {
    return this.assignBasePlan('RENTAL', input);
  }

  async assignFleet(input: AssignBasePlanInput) {
    return this.assignBasePlan('FLEET', input);
  }

  async startTrial(input: StartTrialInput) {
    return this.transitionSubscription({
      subscriptionId: input.subscriptionId,
      toStatus: SubscriptionStatus.TRIALING,
      actorUserId: input.actorUserId,
      lockVersion: input.lockVersion,
      mutate: async ({ baseItem, tx, now }) => {
        if (!baseItem) {
          throw new ConflictException({
            code: SubscriptionLifecycleErrorCode.BASE_PLAN_NOT_ASSIGNED,
            message: SubscriptionLifecycleErrorCode.BASE_PLAN_NOT_ASSIGNED,
          });
        }

        const priceVersion = await this.requireActivatablePriceVersion(
          input.priceVersionId,
          now,
          tx,
        );

        await tx.billingSubscriptionItem.update({
          where: { id: baseItem.id },
          data: {
            status: BillingSubscriptionItemStatus.TRIALING,
            priceVersionId: priceVersion.id,
            priceBookId: priceVersion.priceBookId ?? baseItem.priceBookId,
            validFrom: now,
          },
        });

        return {
          status: BillingStatus.TRIALING,
          trialStartAt: now,
          trialEndAt: input.trialEndAt,
          priceBookId: priceVersion.priceBookId,
          priceVersionId: priceVersion.id,
        };
      },
    });
  }

  async activate(input: ActivateSubscriptionInput) {
    let activatedItemId: string | null = null;

    const result = await this.transitionSubscription({
      subscriptionId: input.subscriptionId,
      toStatus: SubscriptionStatus.ACTIVE,
      actorUserId: input.actorUserId,
      lockVersion: input.lockVersion,
      mutate: async ({ subscription, baseItem, tx, now }) => {
        if (!baseItem) {
          throw new ConflictException({
            code: SubscriptionLifecycleErrorCode.BASE_PLAN_NOT_ASSIGNED,
            message: SubscriptionLifecycleErrorCode.BASE_PLAN_NOT_ASSIGNED,
          });
        }

        const priceVersion = await this.requireActivatablePriceVersion(
          input.priceVersionId,
          now,
          tx,
        );

        const updatedItem = await tx.billingSubscriptionItem.update({
          where: { id: baseItem.id },
          data: {
            status: BillingSubscriptionItemStatus.ACTIVE,
            priceVersionId: priceVersion.id,
            priceBookId: input.priceBookId ?? priceVersion.priceBookId ?? baseItem.priceBookId,
            validFrom: baseItem.validFrom ?? now,
          },
        });
        activatedItemId = updatedItem.id;

        return {
          status: BillingStatus.ACTIVE,
          startedAt: subscription.startedAt ?? now,
          trialStartAt: subscription.trialStartAt,
          trialEndAt: subscription.trialEndAt,
          cancelAtPeriodEnd: false,
          cancelAt: null,
          priceBookId: priceVersion.priceBookId,
          priceVersionId: priceVersion.id,
        };
      },
    });

    if (activatedItemId) {
      await this.quantityLedger.recordSubscriptionActivated({
        organizationId: result.subscription.organizationId,
        subscriptionId: result.subscription.id,
        subscriptionItemId: activatedItemId,
        quantityDelta: Math.max(result.baseItem?.quantity ?? 0, 0) || 1,
        actorUserId: input.actorUserId,
        reason: 'Subscription activated',
        idempotencyKey: buildQuantityIdempotencyKey([
          'subscription-activated',
          result.subscription.id,
          activatedItemId,
        ]),
      });
    }

    return result;
  }

  async pause(input: LifecycleActorContext & { subscriptionId: string }) {
    let pausedItemId: string | null = null;
    let pausedQuantity = 1;

    const result = await this.transitionSubscription({
      subscriptionId: input.subscriptionId,
      toStatus: SubscriptionStatus.PAUSED,
      actorUserId: input.actorUserId,
      lockVersion: input.lockVersion,
      mutate: async ({ subscription, baseItem, tx }) => {
        if (!baseItem) {
          throw new ConflictException({
            code: SubscriptionLifecycleErrorCode.BASE_PLAN_NOT_ASSIGNED,
            message: SubscriptionLifecycleErrorCode.BASE_PLAN_NOT_ASSIGNED,
          });
        }

        await tx.billingSubscriptionItem.update({
          where: { id: baseItem.id },
          data: { status: BillingSubscriptionItemStatus.PAUSED },
        });
        pausedItemId = baseItem.id;
        pausedQuantity = Math.max(baseItem.quantity, 1);

        return { status: BillingStatus.ACTIVE };
      },
    });

    if (pausedItemId) {
      await this.quantityLedger.recordSubscriptionPaused({
        organizationId: result.subscription.organizationId,
        subscriptionId: result.subscription.id,
        subscriptionItemId: pausedItemId,
        quantityDelta: -pausedQuantity,
        actorUserId: input.actorUserId,
        reason: 'Subscription paused',
        idempotencyKey: buildQuantityIdempotencyKey(['subscription-paused', result.subscription.id]),
      });
    }

    return result;
  }

  async markPastDue(
    input: LifecycleActorContext & {
      subscriptionId: string;
      dunningIngressIdempotencyKey?: string | null;
      paymentFailureObservedAt?: Date;
    },
  ) {
    const contract = await this.transitionSubscription({
      subscriptionId: input.subscriptionId,
      toStatus: SubscriptionStatus.PAST_DUE,
      actorUserId: input.actorUserId,
      lockVersion: input.lockVersion,
      mutate: async () => ({ status: BillingStatus.PAST_DUE }),
    });

    await this.graceState.onPaymentFailureObserved({
      organizationId: contract.subscription.organizationId,
      billingSubscriptionId: contract.subscription.id,
      observedAt: input.paymentFailureObservedAt,
      ingressIdempotencyKey: input.dunningIngressIdempotencyKey ?? null,
    });

    return contract;
  }

  async reactivate(
    input: LifecycleActorContext & {
      subscriptionId: string;
      settlementObservedAt?: Date;
    },
  ) {
    const contract = await this.transitionSubscription({
      subscriptionId: input.subscriptionId,
      toStatus: SubscriptionStatus.ACTIVE,
      actorUserId: input.actorUserId,
      lockVersion: input.lockVersion,
      mutate: async ({ subscription, baseItem, tx }) => {
        if (!baseItem) {
          throw new ConflictException({
            code: SubscriptionLifecycleErrorCode.BASE_PLAN_NOT_ASSIGNED,
            message: SubscriptionLifecycleErrorCode.BASE_PLAN_NOT_ASSIGNED,
          });
        }

        await tx.billingSubscriptionItem.update({
          where: { id: baseItem.id },
          data: { status: BillingSubscriptionItemStatus.ACTIVE },
        });

        return {
          status: BillingStatus.ACTIVE,
          cancelAtPeriodEnd: false,
          cancelAt: null,
        };
      },
    });

    await this.graceState.onSettlementObserved({
      organizationId: contract.subscription.organizationId,
      billingSubscriptionId: contract.subscription.id,
      observedAt: input.settlementObservedAt,
    });

    return contract;
  }

  async scheduleCancelAtPeriodEnd(
    input: LifecycleActorContext & { subscriptionId: string; cancelAt?: Date | null },
  ) {
    return this.transitionSubscription({
      subscriptionId: input.subscriptionId,
      toStatus: SubscriptionStatus.CANCEL_SCHEDULED,
      actorUserId: input.actorUserId,
      lockVersion: input.lockVersion,
      mutate: async ({ subscription }) => ({
        status: BillingStatus.ACTIVE,
        cancelAtPeriodEnd: true,
        cancelAt: input.cancelAt ?? subscription.currentPeriodEnd ?? null,
      }),
    });
  }

  async cancelImmediately(
    input: LifecycleActorContext & { subscriptionId: string; allowImmediateCancel?: boolean },
  ) {
    if (!input.allowImmediateCancel) {
      throw new ForbiddenException({
        code: SubscriptionLifecycleErrorCode.IMMEDIATE_CANCEL_FORBIDDEN,
        message: SubscriptionLifecycleErrorCode.IMMEDIATE_CANCEL_FORBIDDEN,
      });
    }

    return this.transitionSubscription({
      subscriptionId: input.subscriptionId,
      toStatus: SubscriptionStatus.CANCELLED,
      actorUserId: input.actorUserId,
      lockVersion: input.lockVersion,
      allowImmediateCancel: true,
      mutate: async ({ subscription, baseItem, tx, now }) => {
        if (baseItem) {
          await tx.billingSubscriptionItem.update({
            where: { id: baseItem.id },
            data: {
              status: BillingSubscriptionItemStatus.CANCELLED,
              validTo: now,
            },
          });
        }

        return {
          status: BillingStatus.CANCELLED,
          cancelAtPeriodEnd: false,
          cancelAt: now,
          endedAt: now,
        };
      },
    });
  }

  async revokeCancellation(input: LifecycleActorContext & { subscriptionId: string }) {
    return this.reactivate(input);
  }

  async scheduleTariffChange(input: SchedulePlanChangeInput) {
    if (!input.productKey) {
      throw new ConflictException({
        code: SubscriptionLifecycleErrorCode.UNSUPPORTED_BASE_PRODUCT,
        message: SubscriptionLifecycleErrorCode.UNSUPPORTED_BASE_PRODUCT,
      });
    }

    return this.scheduleBasePlanReplacement({
      ...input,
      productKey: input.productKey,
      priceVersionId: input.priceVersionId,
    });
  }

  async schedulePriceVersionChange(input: SchedulePlanChangeInput) {
    if (!input.priceVersionId) {
      throw new ConflictException({
        code: SubscriptionLifecycleErrorCode.PRICE_VERSION_REQUIRED,
        message: SubscriptionLifecycleErrorCode.PRICE_VERSION_REQUIRED,
      });
    }

    return this.scheduleBasePlanReplacement({
      ...input,
      priceVersionId: input.priceVersionId,
    });
  }

  async changeBillingAnchor(input: ChangeBillingAnchorInput) {
    if (!Number.isInteger(input.anchorDay) || input.anchorDay < 1 || input.anchorDay > 28) {
      throw new ConflictException({
        code: SubscriptionLifecycleErrorCode.INVALID_ANCHOR_DAY,
        message: SubscriptionLifecycleErrorCode.INVALID_ANCHOR_DAY,
      });
    }

    const subscription = await this.requireSubscription(input.subscriptionId);
    const before = { ...subscription };

    const updated = await this.updateWithLock(subscription.id, subscription.lockVersion, {
      billingAnchorDay: input.anchorDay,
    }, input.lockVersion);

    await this.audit.log({
      organizationId: subscription.organizationId,
      actorUserId: input.actorUserId,
      action: 'SUBSCRIPTION_BILLING_ANCHOR_CHANGED',
      entityType: 'BillingSubscription',
      entityId: subscription.id,
      before,
      after: updated,
    });

    return this.loadContract(updated.id);
  }

  async getContractHistory(organizationId: string) {
    const [subscription, items, auditEntries] = await Promise.all([
      this.prisma.billingSubscription.findFirst({
        where: { organizationId },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.billingSubscriptionItem.findMany({
        where: { organizationId },
        include: {
          billingProduct: { select: { key: true, name: true } },
          priceVersion: { select: { id: true, versionNumber: true, versionLabel: true, status: true } },
          priceBook: { select: { id: true, name: true, interval: true } },
        },
        orderBy: [{ validFrom: 'asc' }, { createdAt: 'asc' }],
      }),
      this.prisma.billingAuditLog.findMany({
        where: {
          organizationId,
          entityType: { in: ['BillingSubscription', 'BillingSubscriptionItem'] },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
    ]);

    return {
      organizationId,
      subscription,
      items,
      auditEntries,
      resolvedAt: new Date(),
    };
  }

  private async assignBasePlan(productKey: BaseProductKey, input: AssignBasePlanInput) {
    const subscription = await this.requireSubscription(input.subscriptionId);
    const currentStatus = await this.resolveCurrentStatus(subscription.id);

    if (
      currentStatus !== SubscriptionStatus.DRAFT &&
      currentStatus !== SubscriptionStatus.TRIALING &&
      currentStatus !== SubscriptionStatus.INCOMPLETE
    ) {
      assertTransitionAllowed(currentStatus, currentStatus);
    }

    const product = await this.prisma.billingCatalogProduct.findUnique({
      where: { key: productKey },
      select: { id: true, key: true },
    });
    if (!product) {
      throw new ConflictException({
        code: SubscriptionLifecycleErrorCode.UNSUPPORTED_BASE_PRODUCT,
        message: SubscriptionLifecycleErrorCode.UNSUPPORTED_BASE_PRODUCT,
      });
    }

    const activeBase = await this.findActiveBaseItem(subscription.organizationId);
    if (
      activeBase &&
      activeBase.status !== BillingSubscriptionItemStatus.DRAFT &&
      activeBase.status !== BillingSubscriptionItemStatus.ENDED &&
      activeBase.status !== BillingSubscriptionItemStatus.CANCELLED
    ) {
      const product = await this.prisma.billingCatalogProduct.findUnique({
        where: { id: activeBase.billingProductId },
        select: { key: true },
      });
      if (product?.key === productKey) {
        return this.loadContract(subscription.id);
      }
      throw new ConflictException({
        code: SubscriptionLifecycleErrorCode.BASE_PLAN_ALREADY_ACTIVE,
        message: SubscriptionLifecycleErrorCode.BASE_PLAN_ALREADY_ACTIVE,
      });
    }

    const now = new Date();

    const item = activeBase
      ? await this.prisma.billingSubscriptionItem.update({
          where: { id: activeBase.id },
          data: {
            billingProductId: product.id,
            priceBookId: input.priceBookId ?? activeBase.priceBookId,
            status: BillingSubscriptionItemStatus.DRAFT,
          },
        })
      : await this.prisma.billingSubscriptionItem.create({
          data: {
            subscriptionId: subscription.id,
            organizationId: subscription.organizationId,
            billingProductId: product.id,
            itemRole: BillingSubscriptionItemRole.BASE_PLAN,
            priceBookId: input.priceBookId ?? null,
            quantity: 0,
            validFrom: now,
            status: BillingSubscriptionItemStatus.DRAFT,
          },
        });

    await this.audit.log({
      organizationId: subscription.organizationId,
      actorUserId: input.actorUserId,
      action: 'SUBSCRIPTION_BASE_PLAN_ASSIGNED',
      entityType: 'BillingSubscriptionItem',
      entityId: item.id,
      after: { productKey, item },
    });

    return this.loadContract(subscription.id);
  }

  private async scheduleBasePlanReplacement(input: SchedulePlanChangeInput) {
    const subscription = await this.requireSubscription(input.subscriptionId);
    const baseItem = await this.findActiveBaseItem(subscription.organizationId);
    if (!baseItem) {
      throw new ConflictException({
        code: SubscriptionLifecycleErrorCode.BASE_PLAN_NOT_ASSIGNED,
        message: SubscriptionLifecycleErrorCode.BASE_PLAN_NOT_ASSIGNED,
      });
    }

    const now = new Date();
    const effectiveAt = input.effectiveAt;
    const product = input.productKey
      ? await this.prisma.billingCatalogProduct.findUniqueOrThrow({
          where: { key: input.productKey },
          select: { id: true },
        })
      : null;

  const result = await this.prisma.$transaction(
      async (tx) => {
        const priceVersion = input.priceVersionId
          ? await this.requireActivatablePriceVersion(
              input.priceVersionId,
              effectiveAt,
              tx,
              baseItem.priceBookId,
            )
          : null;

        await this.priceAssignment.lockSubscriptionItemRow(tx, baseItem.id);

        await tx.billingSubscriptionItem.update({
          where: { id: baseItem.id },
          data: {
            validTo: effectiveAt,
            status:
              effectiveAt <= now
                ? BillingSubscriptionItemStatus.ENDED
                : baseItem.status,
          },
        });

        const replacement = await tx.billingSubscriptionItem.create({
          data: {
            subscriptionId: subscription.id,
            organizationId: subscription.organizationId,
            billingProductId: product?.id ?? baseItem.billingProductId,
            itemRole: BillingSubscriptionItemRole.BASE_PLAN,
            priceBookId: priceVersion?.priceBookId ?? baseItem.priceBookId,
            priceVersionId: priceVersion?.id ?? baseItem.priceVersionId,
            quantity: baseItem.quantity,
            validFrom: effectiveAt,
            status:
              effectiveAt <= now
                ? BillingSubscriptionItemStatus.ACTIVE
                : BillingSubscriptionItemStatus.DRAFT,
            metadata: {
              scheduledReplacementOf: baseItem.id,
              scheduledAt: now.toISOString(),
            } as Prisma.InputJsonValue,
          },
        });

        await this.audit.logInTransaction(tx, {
          organizationId: subscription.organizationId,
          actorUserId: input.actorUserId,
          action: 'SUBSCRIPTION_PLAN_CHANGE_SCHEDULED',
          entityType: 'BillingSubscriptionItem',
          entityId: replacement.id,
          after: replacement,
        });

        if (priceVersion && effectiveAt > now) {
          const executionPayload =
            SubscriptionScheduledPriceAssignmentExecutorService.buildExecutionCommandPayload({
              subscriptionId: subscription.id,
              subscriptionItemId: replacement.id,
              priceVersionId: priceVersion.id,
              effectiveAt: effectiveAt.toISOString(),
              previousItemId: baseItem.id,
            });

          await tx.billingCommand.create({
            data: {
              organizationId: subscription.organizationId,
              commandType:
                BillingCommandType.MASTER_SUBSCRIPTION_EXECUTE_SCHEDULED_PRICE_VERSION,
              idempotencyKey: buildScheduledPriceVersionExecutionCommandKey(replacement.id),
              requestHash: hashBillingCommandRequest(executionPayload),
              requestPayload: executionPayload as Prisma.InputJsonValue,
              status: BillingCommandStatus.PROCESSING,
              aggregateId: subscription.id,
              actorUserId: input.actorUserId ?? null,
              lockVersion: input.lockVersion ?? subscription.lockVersion,
            },
          });

          await this.priceAssignment.enqueuePriceVersionScheduledAuditOnly(tx, {
            organizationId: subscription.organizationId,
            subscriptionId: subscription.id,
            subscriptionItemId: replacement.id,
            targetPriceVersionId: priceVersion.id,
            effectiveAt,
            actorUserId: input.actorUserId,
          });
        }

        if (effectiveAt <= now && priceVersion) {
          await this.quantityLedger.recordBasePlanChanged({
              organizationId: subscription.organizationId,
              subscriptionId: subscription.id,
              subscriptionItemId: replacement.id,
              quantityDelta: 0,
              effectiveAt,
              actorUserId: input.actorUserId,
              reason: 'Base plan changed',
              idempotencyKey: buildQuantityIdempotencyKey([
                'base-plan-changed',
                subscription.id,
                replacement.id,
              ]),
              retroactiveAuthorized: true,
            });

          const { subscriptionRevision } =
            await this.priceAssignment.persistItemAndSubscriptionPricePointers(tx, {
              subscriptionId: subscription.id,
              subscriptionItemId: replacement.id,
              targetPriceVersionId: priceVersion.id,
              priceBookId: priceVersion.priceBookId,
              expectedLockVersion: input.lockVersion ?? subscription.lockVersion,
            });

          await this.priceAssignment.enqueueSubscriptionChanged(tx, {
            organizationId: subscription.organizationId,
            subscriptionId: subscription.id,
            subscriptionItemId: replacement.id,
            targetPriceVersionId: priceVersion.id,
            priceBookId: priceVersion.priceBookId,
            assignAt: effectiveAt,
            actorUserId: input.actorUserId,
            previousPriceVersionId: baseItem.priceVersionId,
            subscriptionRevision,
          });
        }

        return replacement;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    return this.loadContract(subscription.id);
  }

  private async transitionSubscription(params: {
    subscriptionId: string;
    toStatus: SubscriptionStatus;
    actorUserId?: string | null;
    lockVersion?: number;
    allowImmediateCancel?: boolean;
    mutate: (ctx: {
      subscription: Awaited<ReturnType<SubscriptionLifecycleService['requireSubscription']>>;
      baseItem: Awaited<ReturnType<SubscriptionLifecycleService['findActiveBaseItem']>>;
      tx: Prisma.TransactionClient;
      now: Date;
    }) => Promise<Prisma.BillingSubscriptionUpdateInput>;
  }) {
    const subscription = await this.requireSubscription(params.subscriptionId);
    const baseItem = await this.findActiveBaseItem(subscription.organizationId);
    const fromStatus = this.resolveStatusFromParts(subscription, baseItem?.status ?? null);

    try {
      assertTransitionAllowed(fromStatus, params.toStatus, {
        allowImmediateCancel: params.allowImmediateCancel,
      });
    } catch (error) {
      if (error instanceof SubscriptionLifecycleTransitionError) {
        throw new ConflictException({
          code: SubscriptionLifecycleErrorCode.INVALID_TRANSITION,
          fromStatus: error.fromStatus,
          toStatus: error.toStatus,
        });
      }
      throw error;
    }

    const now = new Date();
    const before = { subscription, baseItem };

    const updated = await this.prisma.$transaction(async (tx) => {
      const patch = await params.mutate({
        subscription,
        baseItem,
        tx,
        now,
      });

      const prismaStatus =
        patch.status != null
          ? (patch.status as BillingStatus)
          : mapSubscriptionDomainToPrismaBillingStatus(params.toStatus);

      const updateResult = await tx.billingSubscription.updateMany({
        where: {
          id: subscription.id,
          lockVersion: params.lockVersion ?? subscription.lockVersion,
        },
        data: {
          ...patch,
          status: prismaStatus,
          lockVersion: { increment: 1 },
        },
      });

      if (updateResult.count === 0) {
        throw new ConflictException({
          code: SubscriptionLifecycleErrorCode.OPTIMISTIC_LOCK_FAILED,
          message: SubscriptionLifecycleErrorCode.OPTIMISTIC_LOCK_FAILED,
        });
      }

      const row = await tx.billingSubscription.findUniqueOrThrow({ where: { id: subscription.id } });

      const eventType = resolveSubscriptionLifecycleOutboxEvent({
        fromStatus,
        toStatus: params.toStatus,
      });
      if (eventType) {
        await this.outbox.enqueue(tx, {
          eventType,
          aggregateType: 'BillingSubscription',
          aggregateId: subscription.id,
          organizationId: subscription.organizationId,
          idempotencyKey: buildBillingOutboxIdempotencyKey([
            'subscription-lifecycle',
            subscription.id,
            eventType,
            String(row.lockVersion),
          ]),
          payload: {
            organizationId: subscription.organizationId,
            subscriptionId: subscription.id,
            fromStatus,
            toStatus: params.toStatus,
            actorUserId: params.actorUserId ?? null,
          },
        });
      }

      return row;
    });

    await this.audit.log({
      organizationId: subscription.organizationId,
      actorUserId: params.actorUserId,
      action: 'SUBSCRIPTION_STATUS_TRANSITION',
      entityType: 'BillingSubscription',
      entityId: subscription.id,
      before,
      after: updated,
    });

    return this.loadContract(updated.id);
  }

  private async updateWithLock(
    subscriptionId: string,
    currentLockVersion: number,
    data: Prisma.BillingSubscriptionUpdateInput,
    expectedLockVersion?: number,
  ) {
    const result = await this.prisma.billingSubscription.updateMany({
      where: {
        id: subscriptionId,
        lockVersion: expectedLockVersion ?? currentLockVersion,
      },
      data: {
        ...data,
        lockVersion: { increment: 1 },
      },
    });

    if (result.count === 0) {
      throw new ConflictException({
        code: SubscriptionLifecycleErrorCode.OPTIMISTIC_LOCK_FAILED,
        message: SubscriptionLifecycleErrorCode.OPTIMISTIC_LOCK_FAILED,
      });
    }

    return this.prisma.billingSubscription.findUniqueOrThrow({ where: { id: subscriptionId } });
  }

  private async requireActivatablePriceVersion(
    priceVersionId: string,
    asOf: Date,
    tx: Prisma.TransactionClient | PrismaService = this.prisma,
    priceBookId?: string | null,
  ) {
    const version = await this.priceVersionAssignability.assertPriceVersionAssignable(
      priceVersionId,
      { assignAt: asOf, priceBookId },
      tx,
    );

    return {
      id: version.id,
      priceBookId: version.priceBookId,
      status: version.status,
      effectiveFrom: version.effectiveFrom,
      effectiveTo: version.effectiveTo,
    };
  }

  private async requireSubscription(subscriptionId: string) {
    const subscription = await this.prisma.billingSubscription.findUnique({
      where: { id: subscriptionId },
    });
    if (!subscription) {
      throw new NotFoundException({
        code: SubscriptionLifecycleErrorCode.SUBSCRIPTION_NOT_FOUND,
        message: SubscriptionLifecycleErrorCode.SUBSCRIPTION_NOT_FOUND,
      });
    }
    return subscription;
  }

  private async findActiveBaseItem(organizationId: string) {
    return this.prisma.billingSubscriptionItem.findFirst({
      where: {
        organizationId,
        itemRole: BillingSubscriptionItemRole.BASE_PLAN,
        status: {
          in: [
            BillingSubscriptionItemStatus.DRAFT,
            BillingSubscriptionItemStatus.TRIALING,
            BillingSubscriptionItemStatus.ACTIVE,
            BillingSubscriptionItemStatus.PAUSED,
          ],
        },
      },
      orderBy: { validFrom: 'desc' },
    });
  }

  private resolveStatusFromParts(
    subscription: {
      status: BillingStatus;
      cancelAtPeriodEnd: boolean;
      trialStartAt: Date | null;
      startedAt: Date | null;
      endedAt: Date | null;
    },
    baseItemStatus: BillingSubscriptionItemStatus | null,
  ) {
    return resolveSubscriptionDomainStatus({
      status: subscription.status,
      cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
      trialStartAt: subscription.trialStartAt,
      startedAt: subscription.startedAt,
      endedAt: subscription.endedAt,
      baseItemStatus,
    });
  }

  private async resolveCurrentStatus(subscriptionId: string) {
    const subscription = await this.requireSubscription(subscriptionId);
    const baseItem = await this.findActiveBaseItem(subscription.organizationId);
    return this.resolveStatusFromParts(subscription, baseItem?.status ?? null);
  }

  async getContractState(subscriptionId: string) {
    return this.loadContract(subscriptionId);
  }

  async getContractStateInTransaction(
    tx: Prisma.TransactionClient,
    subscriptionId: string,
  ) {
    return this.loadContract(subscriptionId, tx);
  }

  /**
   * Canonical CBE lifecycle command ingress (cbe.lifecycle-command.v1).
   * STI webhook adapter and internal jobs call this path — no direct Stripe subscription writes here.
   */
  async ingestLifecycleCommand(
    raw: unknown,
    actor?: { actorUserId?: string | null },
  ): Promise<CbeLifecycleCommandResultV1> {
    const correlationId =
      raw &&
      typeof raw === 'object' &&
      typeof (raw as { correlationId?: unknown }).correlationId === 'string'
        ? (raw as { correlationId: string }).correlationId
        : 'unknown-correlation';

    if (!validateCbePayload('lifecycleCommand', raw)) {
      return buildLifecycleCommandResult({
        correlationId,
        status: 'REJECTED',
        rejectCode: LifecycleCommandRejectCode.SCHEMA_VALIDATION_FAILED,
      });
    }

    const command = raw as CbeLifecycleCommandV1;
    const ingressMode = resolveBillingLifecycleIngressMode();

    const duplicate = await this.findLifecycleIngressDuplicate(command);
    if (duplicate) {
      return duplicate;
    }

    if (ingressMode === 'disabled') {
      return buildLifecycleCommandResult({
        correlationId: command.correlationId,
        status: 'REJECTED',
        rejectCode: LifecycleCommandRejectCode.INGRESS_DISABLED,
      });
    }

    const subscription = await this.prisma.billingSubscription.findUnique({
      where: { id: command.billingSubscriptionId },
    });

    if (!subscription) {
      return buildLifecycleCommandResult({
        correlationId: command.correlationId,
        status: 'REJECTED',
        rejectCode: LifecycleCommandRejectCode.SUBSCRIPTION_NOT_FOUND,
      });
    }

    try {
      assertLifecycleCommandTenantScope({
        commandOrganizationId: command.organizationId,
        subscriptionOrganizationId: subscription.organizationId,
        billingSubscriptionId: subscription.id,
        commandBillingSubscriptionId: command.billingSubscriptionId,
      });
    } catch (error) {
      if (error instanceof LifecycleCommandScopeError) {
        return buildLifecycleCommandResult({
          correlationId: command.correlationId,
          status: 'REJECTED',
          rejectCode: error.rejectCode,
        });
      }
      throw error;
    }

    const commandLockVersion = extractLifecycleCommandLockVersion(command);
    if (
      isStaleLifecycleCommand({
        commandLockVersion,
        subscriptionLockVersion: subscription.lockVersion,
      })
    ) {
      return buildLifecycleCommandResult({
        correlationId: command.correlationId,
        status: 'REJECTED',
        rejectCode: LifecycleCommandRejectCode.STALE_COMMAND,
        lockVersion: subscription.lockVersion,
      });
    }

    let ingressClaim: Awaited<ReturnType<SubscriptionLifecycleService['claimLifecycleIngressCommand']>>;
    try {
      ingressClaim = await this.claimLifecycleIngressCommand(command, actor?.actorUserId);
    } catch (error) {
      const rejectCode = this.mapLifecycleIngressError(error);
      return buildLifecycleCommandResult({
        correlationId: command.correlationId,
        status: 'REJECTED',
        rejectCode,
        lockVersion: subscription.lockVersion,
      });
    }

    if (ingressClaim.replayed && ingressClaim.storedResult) {
      return this.toDuplicateLifecycleResult(command, ingressClaim.storedResult);
    }

    if (ingressMode === 'shadow') {
      const deferred = buildLifecycleCommandResult({
        correlationId: command.correlationId,
        status: 'DEFERRED',
        rejectCode: 'SHADOW_MODE_NO_WRITE',
        lockVersion: subscription.lockVersion,
      });
      await this.finalizeLifecycleIngressCommand(ingressClaim.commandId, deferred);
      return deferred;
    }

    try {
      const outcome = await this.dispatchLifecycleCommand(command, actor);
      const accepted = buildLifecycleCommandResult({
        correlationId: command.correlationId,
        status: 'ACCEPTED',
        lockVersion: outcome.lockVersion,
        outboxEventIds: outcome.outboxEventIds,
      });
      await this.finalizeLifecycleIngressCommand(ingressClaim.commandId, accepted);
      return accepted;
    } catch (error) {
      const rejectCode = this.mapLifecycleIngressError(error);
      const rejected = buildLifecycleCommandResult({
        correlationId: command.correlationId,
        status: 'REJECTED',
        rejectCode,
        lockVersion: subscription.lockVersion,
      });
      await this.finalizeLifecycleIngressCommand(ingressClaim.commandId, rejected, {
        markFailed: true,
        errorCode: rejectCode,
      });
      return rejected;
    }
  }

  private toDuplicateLifecycleResult(
    command: CbeLifecycleCommandV1,
    prior: CbeLifecycleCommandResultV1,
  ): CbeLifecycleCommandResultV1 {
    return buildLifecycleCommandResult({
      correlationId: command.correlationId,
      status: 'DUPLICATE',
      lockVersion: prior.lockVersion,
      outboxEventIds: prior.outboxEventIds,
    });
  }

  private async findLifecycleIngressDuplicate(
    command: CbeLifecycleCommandV1,
  ): Promise<CbeLifecycleCommandResultV1 | null> {
    const existing = await this.prisma.billingCommand.findUnique({
      where: {
        organizationId_idempotencyKey: {
          organizationId: command.organizationId,
          idempotencyKey: command.idempotencyKey,
        },
      },
    });

    if (!existing || existing.commandType !== CBE_LIFECYCLE_INGEST_BILLING_COMMAND_TYPE) {
      return null;
    }

    if (existing.status !== BillingCommandStatus.COMPLETED || existing.resultJson == null) {
      return null;
    }

    return this.toDuplicateLifecycleResult(
      command,
      existing.resultJson as unknown as CbeLifecycleCommandResultV1,
    );
  }

  private async claimLifecycleIngressCommand(
    command: CbeLifecycleCommandV1,
    actorUserId?: string | null,
  ): Promise<{
    commandId: string;
    replayed: boolean;
    storedResult?: CbeLifecycleCommandResultV1;
  }> {
    const requestHash = hashBillingCommandRequest(command);
    const requestPayload = sanitizeBillingAuditPayload(
      command as unknown,
    ) as Record<string, unknown>;

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.billingCommand.findUnique({
        where: {
          organizationId_idempotencyKey: {
            organizationId: command.organizationId,
            idempotencyKey: command.idempotencyKey,
          },
        },
      });

      if (existing) {
        if (existing.requestHash !== requestHash) {
          throw new ConflictException({
            code: LifecycleCommandRejectCode.IDEMPOTENCY_PAYLOAD_MISMATCH,
            message: LifecycleCommandRejectCode.IDEMPOTENCY_PAYLOAD_MISMATCH,
          });
        }

        if (
          existing.status === BillingCommandStatus.COMPLETED &&
          existing.resultJson != null
        ) {
          return {
            commandId: existing.id,
            replayed: true,
            storedResult: existing.resultJson as unknown as CbeLifecycleCommandResultV1,
          };
        }

        if (existing.status === BillingCommandStatus.PROCESSING) {
          throw new ConflictException({
            code: LifecycleCommandRejectCode.CONCURRENT_COMMAND_IN_PROGRESS,
            message: LifecycleCommandRejectCode.CONCURRENT_COMMAND_IN_PROGRESS,
          });
        }

        const resumed = await tx.billingCommand.update({
          where: { id: existing.id },
          data: {
            status: BillingCommandStatus.PROCESSING,
            failedAt: null,
            errorCode: null,
            errorMessage: null,
            actorUserId: actorUserId ?? existing.actorUserId,
            lockVersion: extractLifecycleCommandLockVersion(command) ?? existing.lockVersion,
          },
        });
        return { commandId: resumed.id, replayed: false };
      }

      const created = await tx.billingCommand.create({
        data: {
          organizationId: command.organizationId,
          commandType: CBE_LIFECYCLE_INGEST_BILLING_COMMAND_TYPE,
          idempotencyKey: command.idempotencyKey,
          requestHash,
          requestPayload: requestPayload as Prisma.InputJsonValue,
          actorUserId: actorUserId ?? null,
          status: BillingCommandStatus.PROCESSING,
          aggregateId: command.billingSubscriptionId,
          lockVersion: extractLifecycleCommandLockVersion(command),
        },
      });

      return { commandId: created.id, replayed: false };
    });
  }

  private async finalizeLifecycleIngressCommand(
    commandId: string,
    result: CbeLifecycleCommandResultV1,
    opts?: { markFailed?: boolean; errorCode?: string },
  ): Promise<void> {
    await this.prisma.billingCommand.update({
      where: { id: commandId },
      data: {
        status: opts?.markFailed
          ? BillingCommandStatus.FAILED
          : BillingCommandStatus.COMPLETED,
        resultJson: sanitizeBillingAuditPayload(result as unknown) as Prisma.InputJsonValue,
        completedAt: opts?.markFailed ? null : new Date(),
        failedAt: opts?.markFailed ? new Date() : null,
        errorCode: opts?.errorCode ?? null,
        errorMessage: opts?.markFailed ? result.rejectCode ?? result.status : null,
      },
    });
  }

  private mapLifecycleIngressError(error: unknown): LifecycleCommandRejectCode {
    if (error instanceof ConflictException) {
      const response = error.getResponse();
      if (response && typeof response === 'object' && 'code' in response) {
        const code = String((response as { code: string }).code);
        if (code === SubscriptionLifecycleErrorCode.INVALID_TRANSITION) {
          return LifecycleCommandRejectCode.INVALID_TRANSITION;
        }
        if (code === SubscriptionLifecycleErrorCode.OPTIMISTIC_LOCK_FAILED) {
          return LifecycleCommandRejectCode.OPTIMISTIC_LOCK_FAILED;
        }
        if (code === LifecycleCommandRejectCode.IDEMPOTENCY_PAYLOAD_MISMATCH) {
          return LifecycleCommandRejectCode.IDEMPOTENCY_PAYLOAD_MISMATCH;
        }
        if (code === LifecycleCommandRejectCode.CONCURRENT_COMMAND_IN_PROGRESS) {
          return LifecycleCommandRejectCode.CONCURRENT_COMMAND_IN_PROGRESS;
        }
      }
    }
    if (error instanceof NotFoundException) {
      return LifecycleCommandRejectCode.SUBSCRIPTION_NOT_FOUND;
    }
    this.logger.error('Unhandled lifecycle ingress error', error as Error);
    return LifecycleCommandRejectCode.UNKNOWN_COMMAND;
  }

  private async dispatchLifecycleCommand(
    command: CbeLifecycleCommandV1,
    actor?: { actorUserId?: string | null },
  ): Promise<{ lockVersion: number; outboxEventIds?: string[] }> {
    const lockVersion = extractLifecycleCommandLockVersion(command) ?? undefined;
    const actorUserId = actor?.actorUserId ?? null;
    const subscriptionId = command.billingSubscriptionId;

    switch (command.commandName) {
      case 'MarkPastDue': {
        const contract = await this.markPastDue({
          subscriptionId,
          actorUserId,
          lockVersion,
          dunningIngressIdempotencyKey: command.idempotencyKey,
          paymentFailureObservedAt: this.parseCommandObservedAt(command),
        });
        return { lockVersion: contract.lockVersion };
      }
      case 'ClearPastDue': {
        const contract = await this.reactivate({
          subscriptionId,
          actorUserId,
          lockVersion,
          settlementObservedAt: this.parseCommandObservedAt(command),
        });
        return { lockVersion: contract.lockVersion };
      }
      case 'AcknowledgeScheduledCancel': {
        const contract = await this.scheduleCancelAtPeriodEnd({
          subscriptionId,
          actorUserId,
          lockVersion,
          cancelAt: this.parseOptionalIsoDate(command.payload?.cancelAt),
        });
        return { lockVersion: contract.lockVersion };
      }
      case 'AcknowledgeTerminalCancel': {
        const contract = await this.cancelImmediately({
          subscriptionId,
          actorUserId,
          lockVersion,
          allowImmediateCancel: true,
        });
        return { lockVersion: contract.lockVersion };
      }
      case 'SyncProviderIdentifiers': {
        return this.syncProviderIdentifiersFromCommand(command, actorUserId);
      }
      case 'ApplyStripeSubscriptionProjection': {
        return this.applyStripeSubscriptionProjectionFromCommand(command, actorUserId);
      }
      default:
        throw new ConflictException({
          code: LifecycleCommandRejectCode.UNKNOWN_COMMAND,
          message: LifecycleCommandRejectCode.UNKNOWN_COMMAND,
        });
    }
  }

  private parseCommandObservedAt(command: CbeLifecycleCommandV1): Date {
    const parsed = new Date(command.requestedAt);
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  }

  private parseOptionalIsoDate(value: unknown): Date | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value !== 'string') return undefined;
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? undefined : parsed;
  }

  private async syncProviderIdentifiersFromCommand(
    command: CbeLifecycleCommandV1,
    actorUserId: string | null,
  ): Promise<{ lockVersion: number }> {
    const subscription = await this.requireSubscription(command.billingSubscriptionId);
    const before = { ...subscription };

    const data: Prisma.BillingSubscriptionUpdateInput = {};
    if (command.stripeSubscriptionId) {
      data.stripeSubscriptionId = command.stripeSubscriptionId;
    }
    const stripeCustomerId = this.readStripeCustomerId(command);
    if (stripeCustomerId) {
      data.stripeCustomerId = stripeCustomerId;
    }

    if (Object.keys(data).length === 0) {
      return { lockVersion: subscription.lockVersion };
    }

    const updated = await this.updateWithLock(
      subscription.id,
      subscription.lockVersion,
      data,
      extractLifecycleCommandLockVersion(command) ?? subscription.lockVersion,
    );

    await this.audit.log({
      organizationId: subscription.organizationId,
      actorUserId,
      action: 'SUBSCRIPTION_PROVIDER_IDENTIFIERS_SYNCED',
      entityType: 'BillingSubscription',
      entityId: subscription.id,
      before,
      after: updated,
    });

    return { lockVersion: updated.lockVersion };
  }

  private readStripeCustomerId(command: CbeLifecycleCommandV1): string | null {
    const payload = command.payload;
    if (payload && typeof payload === 'object') {
      const customer = (payload as { stripeCustomerId?: unknown }).stripeCustomerId;
      if (typeof customer === 'string' && customer.length > 0) {
        return customer;
      }
    }
    const facts = command.providerFinancialFacts;
    if (facts && typeof facts === 'object') {
      const customer = (facts as { stripeCustomerId?: unknown }).stripeCustomerId;
      if (typeof customer === 'string' && customer.length > 0) {
        return customer;
      }
    }
    return null;
  }

  private async applyStripeSubscriptionProjectionFromCommand(
    command: CbeLifecycleCommandV1,
    actorUserId: string | null,
  ): Promise<{ lockVersion: number }> {
    const projection = this.extractStripeProjectionFacts(command);
    if (!projection.stripeStatus) {
      throw new ConflictException({
        code: LifecycleCommandRejectCode.PROJECTION_PAYLOAD_INVALID,
        message: LifecycleCommandRejectCode.PROJECTION_PAYLOAD_INVALID,
      });
    }

    await this.syncProviderIdentifiersFromCommand(command, actorUserId);

    const targetStatus = mapStripeSubscriptionToDomainStatus(projection.stripeStatus, {
      cancelAtPeriodEnd: projection.cancelAtPeriodEnd,
    });

    const lockVersion = extractLifecycleCommandLockVersion(command) ?? undefined;
    const subscriptionId = command.billingSubscriptionId;

    switch (targetStatus) {
      case SubscriptionStatus.PAST_DUE:
        return { lockVersion: (await this.markPastDue({ subscriptionId, actorUserId, lockVersion })).lockVersion };
      case SubscriptionStatus.ACTIVE:
        return { lockVersion: (await this.reactivate({ subscriptionId, actorUserId, lockVersion })).lockVersion };
      case SubscriptionStatus.CANCEL_SCHEDULED:
        return {
          lockVersion: (
            await this.scheduleCancelAtPeriodEnd({
              subscriptionId,
              actorUserId,
              lockVersion,
              cancelAt: projection.cancelAt,
            })
          ).lockVersion,
        };
      case SubscriptionStatus.CANCELLED:
        return {
          lockVersion: (
            await this.cancelImmediately({
              subscriptionId,
              actorUserId,
              lockVersion,
              allowImmediateCancel: true,
            })
          ).lockVersion,
        };
      case SubscriptionStatus.PAUSED:
        return { lockVersion: (await this.pause({ subscriptionId, actorUserId, lockVersion })).lockVersion };
      case SubscriptionStatus.TRIALING: {
        const trialEndRaw = projection.trialEndAt;
        if (!trialEndRaw) {
          throw new ConflictException({
            code: LifecycleCommandRejectCode.PROJECTION_PAYLOAD_INVALID,
            message: LifecycleCommandRejectCode.PROJECTION_PAYLOAD_INVALID,
          });
        }
        const priceVersionId =
          (command.payload?.priceVersionId as string | undefined) ?? undefined;
        if (!priceVersionId) {
          throw new ConflictException({
            code: LifecycleCommandRejectCode.PROJECTION_PAYLOAD_INVALID,
            message: LifecycleCommandRejectCode.PROJECTION_PAYLOAD_INVALID,
          });
        }
        return {
          lockVersion: (
            await this.startTrial({
              subscriptionId,
              actorUserId,
              lockVersion,
              priceVersionId,
              trialEndAt: trialEndRaw,
            })
          ).lockVersion,
        };
      }
      default:
        throw new ConflictException({
          code: LifecycleCommandRejectCode.INVALID_TRANSITION,
          message: LifecycleCommandRejectCode.INVALID_TRANSITION,
        });
    }
  }

  private extractStripeProjectionFacts(command: CbeLifecycleCommandV1): {
    stripeStatus: string | null;
    cancelAtPeriodEnd: boolean;
    cancelAt?: Date | null;
    trialEndAt?: Date | null;
  } {
    const facts = command.providerFinancialFacts ?? command.payload ?? {};
    const record =
      facts && typeof facts === 'object' ? (facts as Record<string, unknown>) : {};
    const stripeStatus =
      (typeof record.stripeSubscriptionStatus === 'string' && record.stripeSubscriptionStatus) ||
      (typeof record.stripeStatus === 'string' && record.stripeStatus) ||
      (typeof record.status === 'string' && record.status) ||
      null;
    const cancelAtPeriodEnd =
      record.cancelAtPeriodEnd === true || record.cancel_at_period_end === true;
    const cancelAt =
      typeof record.cancelAt === 'string'
        ? new Date(record.cancelAt)
        : typeof record.cancel_at === 'string'
          ? new Date(record.cancel_at)
          : null;
    const trialEndAt =
      typeof record.trialEndAt === 'string'
        ? new Date(record.trialEndAt)
        : typeof record.trial_end === 'string'
          ? new Date(record.trial_end)
          : null;

    return {
      stripeStatus,
      cancelAtPeriodEnd,
      cancelAt: cancelAt && !Number.isNaN(cancelAt.getTime()) ? cancelAt : null,
      trialEndAt: trialEndAt && !Number.isNaN(trialEndAt.getTime()) ? trialEndAt : null,
    };
  }

  private async loadContract(
    subscriptionId: string,
    client: Prisma.TransactionClient | PrismaService = this.prisma,
  ) {
    const subscription = await client.billingSubscription.findUnique({
      where: { id: subscriptionId },
    });
    if (!subscription) {
      throw new NotFoundException({
        code: SubscriptionLifecycleErrorCode.SUBSCRIPTION_NOT_FOUND,
        message: SubscriptionLifecycleErrorCode.SUBSCRIPTION_NOT_FOUND,
      });
    }

    const baseItem = await client.billingSubscriptionItem.findFirst({
      where: {
        organizationId: subscription.organizationId,
        itemRole: BillingSubscriptionItemRole.BASE_PLAN,
        status: {
          in: [
            BillingSubscriptionItemStatus.DRAFT,
            BillingSubscriptionItemStatus.TRIALING,
            BillingSubscriptionItemStatus.ACTIVE,
            BillingSubscriptionItemStatus.PAUSED,
          ],
        },
      },
      orderBy: { validFrom: 'desc' },
    });

    const items = await client.billingSubscriptionItem.findMany({
      where: { subscriptionId },
      include: {
        billingProduct: { select: { key: true, name: true } },
        priceVersion: { select: { id: true, versionNumber: true, status: true } },
      },
      orderBy: { validFrom: 'desc' },
    });

    const domainStatus = this.resolveStatusFromParts(subscription, baseItem?.status ?? null);

    return {
      subscription,
      domainStatus,
      baseItem,
      items,
      lockVersion: subscription.lockVersion,
    };
  }

}

export { SubscriptionLifecycleTransitionError };
