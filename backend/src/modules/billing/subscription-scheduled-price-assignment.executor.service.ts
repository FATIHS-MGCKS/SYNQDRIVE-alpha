import { ConflictException, Injectable, Logger } from '@nestjs/common';
import { BillingCommandStatus, BillingSubscriptionItemStatus, Prisma } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { BillingAuditService } from './billing-audit.service';
import {
  BillingCommandType,
  hashBillingCommandRequest,
  sanitizeBillingAuditPayload,
} from './domain/billing-command';
import { SubscriptionLifecycleErrorCode } from './domain/subscription-lifecycle';
import { SubscriptionPriceAssignmentService } from './subscription-price-assignment.service';

interface ScheduledExecutionPayload {
  subscriptionId: string;
  subscriptionItemId: string;
  priceVersionId: string;
  effectiveAt: string;
  previousItemId?: string | null;
}

@Injectable()
export class SubscriptionScheduledPriceAssignmentExecutorService {
  private readonly logger = new Logger(SubscriptionScheduledPriceAssignmentExecutorService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly priceAssignment: SubscriptionPriceAssignmentService,
    private readonly audit: BillingAuditService,
  ) {}

  async runDueAssignments(limit = 25): Promise<{ processed: number }> {
    const now = new Date();
    const due = await this.prisma.billingCommand.findMany({
      where: {
        commandType: BillingCommandType.MASTER_SUBSCRIPTION_EXECUTE_SCHEDULED_PRICE_VERSION,
        status: BillingCommandStatus.PROCESSING,
      },
      orderBy: { createdAt: 'asc' },
      take: limit,
    });

    let processed = 0;
    for (const row of due) {
      const payload = row.requestPayload as unknown as ScheduledExecutionPayload;
      const effectiveAt = new Date(payload.effectiveAt);
      if (Number.isNaN(effectiveAt.getTime()) || effectiveAt > now) {
        continue;
      }
      await this.executeScheduledCommand(row.id);
      processed += 1;
    }

    return { processed };
  }

  async executeScheduledCommand(commandId: string): Promise<void> {
    await this.prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`
          SELECT id FROM billing_commands WHERE id = ${commandId}::uuid FOR UPDATE
        `;

        const command = await tx.billingCommand.findUniqueOrThrow({
          where: { id: commandId },
        });

        if (command.status !== BillingCommandStatus.PROCESSING) {
          return;
        }

        const payload = command.requestPayload as unknown as ScheduledExecutionPayload;
        const assignAt = new Date(payload.effectiveAt);
        const replacementItem = await tx.billingSubscriptionItem.findUniqueOrThrow({
          where: { id: payload.subscriptionItemId },
        });

        try {
          await this.priceAssignment.revalidateAssignable(tx, payload.priceVersionId, {
            priceBookId: replacementItem.priceBookId,
            assignAt,
          });
        } catch (error) {
          await tx.billingCommand.update({
            where: { id: commandId },
            data: {
              status: BillingCommandStatus.FAILED,
              failedAt: new Date(),
              errorCode: SubscriptionLifecycleErrorCode.SCHEDULED_ASSIGNMENT_STALE,
              errorMessage: SubscriptionLifecycleErrorCode.SCHEDULED_ASSIGNMENT_STALE,
            },
          });

          await this.audit.logInTransaction(tx, {
            organizationId: command.organizationId,
            actorUserId: command.actorUserId,
            action: 'SCHEDULED_PRICE_VERSION_ASSIGNMENT_STALE',
            entityType: 'BillingCommand',
            entityId: commandId,
            reason: SubscriptionLifecycleErrorCode.SCHEDULED_ASSIGNMENT_STALE,
          });

          if (error instanceof ConflictException) {
            return;
          }
          throw error;
        }

        const now = new Date();
        if (payload.previousItemId) {
          await tx.billingSubscriptionItem.updateMany({
            where: { id: payload.previousItemId },
            data: {
              validTo: assignAt,
              status: BillingSubscriptionItemStatus.ENDED,
            },
          });
        }

        await tx.billingSubscriptionItem.update({
          where: { id: replacementItem.id },
          data: { status: BillingSubscriptionItemStatus.ACTIVE },
        });

        const { subscriptionRevision } =
          await this.priceAssignment.persistItemAndSubscriptionPricePointers(tx, {
            subscriptionId: payload.subscriptionId,
            subscriptionItemId: replacementItem.id,
            targetPriceVersionId: payload.priceVersionId,
            priceBookId: replacementItem.priceBookId,
          });

        await this.priceAssignment.enqueueSubscriptionChanged(tx, {
          organizationId: command.organizationId,
          subscriptionId: payload.subscriptionId,
          subscriptionItemId: replacementItem.id,
          targetPriceVersionId: payload.priceVersionId,
          priceBookId: replacementItem.priceBookId,
          assignAt,
          actorUserId: command.actorUserId,
          subscriptionRevision,
        });

        await tx.billingCommand.update({
          where: { id: commandId },
          data: {
            status: BillingCommandStatus.COMPLETED,
            completedAt: now,
            resultJson: sanitizeBillingAuditPayload({
              subscriptionItemId: replacementItem.id,
              priceVersionId: payload.priceVersionId,
              executedAt: now.toISOString(),
            }) as Prisma.InputJsonValue,
          },
        });

        await this.audit.logInTransaction(tx, {
          organizationId: command.organizationId,
          actorUserId: command.actorUserId,
          action: 'SCHEDULED_PRICE_VERSION_ASSIGNMENT_EXECUTED',
          entityType: 'BillingSubscriptionItem',
          entityId: replacementItem.id,
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  static buildExecutionCommandPayload(input: ScheduledExecutionPayload): Record<string, unknown> {
    return {
      subscriptionId: input.subscriptionId,
      subscriptionItemId: input.subscriptionItemId,
      priceVersionId: input.priceVersionId,
      effectiveAt: input.effectiveAt,
      previousItemId: input.previousItemId ?? null,
    };
  }

  static executionRequestHash(payload: Record<string, unknown>): string {
    return hashBillingCommandRequest(payload);
  }
}