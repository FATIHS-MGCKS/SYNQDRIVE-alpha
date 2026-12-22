import { Injectable, Logger } from '@nestjs/common';
import { BillingDunningPhase } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { isOpd01DunningActive } from '../dunning/opd01-dunning.registry';
import {
  ClaimReminderMilestoneResult,
  GraceStateService,
} from '../dunning/grace-state.service';
import { opd01DunningReminderEventType } from './opd01-dunning-notification.pure';
import {
  isOpd01NotificationsActive,
  OPD01_DUNNING_NOTIFICATION_BATCH_SIZE,
} from './opd01-dunning-notification.registry';
import { BillingEmailSenderService } from './billing-email-sender.service';

export type DunningNotificationOutcome =
  | 'skipped_flag'
  | 'skipped_dunning_inactive'
  | 'skipped_already_sent'
  | 'skipped_not_sendable'
  | 'delivered'
  | 'failed_retryable'
  | 'failed_dead';

export interface DunningNotificationRunResult {
  billingSubscriptionId: string;
  milestoneDay: number;
  idempotencyKey: string;
  outcome: DunningNotificationOutcome;
}

@Injectable()
export class BillingDunningNotificationProcessorService {
  private readonly logger = new Logger(BillingDunningNotificationProcessorService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly graceState: GraceStateService,
    private readonly sender: BillingEmailSenderService,
  ) {}

  notificationsFeatureActive(env: NodeJS.ProcessEnv = process.env): boolean {
    return isOpd01NotificationsActive(env) && isOpd01DunningActive(env);
  }

  async processActiveDunningBatch(
    asOf: Date = new Date(),
    limit = OPD01_DUNNING_NOTIFICATION_BATCH_SIZE,
  ): Promise<DunningNotificationRunResult[]> {
    if (!this.notificationsFeatureActive()) {
      return [];
    }

    const states = await this.prisma.billingSubscriptionDunningState.findMany({
      where: {
        phase: { in: [BillingDunningPhase.IN_GRACE, BillingDunningPhase.SUSPENDED] },
        graceAnchorAt: { not: null },
      },
      orderBy: { updatedAt: 'asc' },
      take: limit,
      select: {
        organizationId: true,
        billingSubscriptionId: true,
      },
    });

    const results: DunningNotificationRunResult[] = [];
    for (const state of states) {
      const claims = await this.graceState.claimAllDueReminderMilestones({
        organizationId: state.organizationId,
        billingSubscriptionId: state.billingSubscriptionId,
        asOf,
      });
      for (const claim of claims) {
        results.push(
          await this.deliverReminderForClaim({
            organizationId: state.organizationId,
            billingSubscriptionId: state.billingSubscriptionId,
            claim,
          }),
        );
      }
    }
    return results;
  }

  private async deliverReminderForClaim(input: {
    organizationId: string;
    billingSubscriptionId: string;
    claim: ClaimReminderMilestoneResult;
  }): Promise<DunningNotificationRunResult> {
    const eventType = opd01DunningReminderEventType(input.claim.milestoneDay);
    const sendResult = await this.sender.sendOpd01DunningReminder({
      organizationId: input.organizationId,
      billingSubscriptionId: input.billingSubscriptionId,
      milestoneDay: input.claim.milestoneDay,
      reminderIdempotencyKey: input.claim.idempotencyKey,
      eventType,
    });

    const base = {
      billingSubscriptionId: input.billingSubscriptionId,
      milestoneDay: input.claim.milestoneDay,
      idempotencyKey: input.claim.idempotencyKey,
    };

    if (sendResult.skipped && sendResult.skipReason === 'already_sent') {
      return { ...base, outcome: 'skipped_already_sent' };
    }
    if (sendResult.skipped) {
      return { ...base, outcome: 'skipped_not_sendable' };
    }
    if (sendResult.success) {
      this.logger.log(
        `OPD-01 dunning notification sent sub=${input.billingSubscriptionId} day=${input.claim.milestoneDay}`,
      );
      return { ...base, outcome: 'delivered' };
    }
    if (sendResult.retryable) {
      return { ...base, outcome: 'failed_retryable' };
    }
    return { ...base, outcome: 'failed_dead' };
  }
}