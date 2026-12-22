import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { BillingDunningPhase, Prisma } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import {
  isOpd01DunningActive,
  OPD01_STANDARD_GRACE_CALENDAR_DAYS,
  type Opd01ReminderMilestoneDay,
} from './opd01-dunning.registry';
import {
  buildOpd01ReminderIdempotencyKey,
  calendarDaysSinceGraceAnchor,
  gracePeriodEndsAtFromAnchor,
  isOpd01ProductiveSuspensionDue,
  listOpd01MilestonesDueForCalendarDay,
  startOfUtcCalendarDay,
} from './opd01-dunning.pure';

export interface Opd01DunningSnapshot {
  organizationId: string;
  billingSubscriptionId: string;
  active: boolean;
  phase: BillingDunningPhase;
  graceAnchorAt: string | null;
  gracePeriodEndsAt: string | null;
  calendarDayOffset: number | null;
  productiveSuspensionDue: boolean;
  inProductiveGrace: boolean;
  standardGraceCalendarDays: number;
}

export interface ClaimReminderMilestoneResult {
  milestoneDay: Opd01ReminderMilestoneDay;
  idempotencyKey: string;
  newlyClaimed: boolean;
}

@Injectable()
export class GraceStateService {
  private readonly logger = new Logger(GraceStateService.name);

  constructor(private readonly prisma: PrismaService) {}

  isFeatureActive(env: NodeJS.ProcessEnv = process.env): boolean {
    return isOpd01DunningActive(env);
  }

  async onPaymentFailureObserved(input: {
    organizationId: string;
    billingSubscriptionId: string;
    observedAt?: Date;
    ingressIdempotencyKey?: string | null;
    tx?: Prisma.TransactionClient;
  }): Promise<{ applied: boolean; anchorSet: boolean; snapshot: Opd01DunningSnapshot | null }> {
    if (!this.isFeatureActive()) {
      return { applied: false, anchorSet: false, snapshot: null };
    }

    const observedAt = input.observedAt ?? new Date();
    const db = input.tx ?? this.prisma;

    const existing = await db.billingSubscriptionDunningState.findUnique({
      where: { billingSubscriptionId: input.billingSubscriptionId },
    });

    if (existing && existing.organizationId !== input.organizationId) {
      throw new ForbiddenException('Dunning state organization mismatch');
    }

    const reopenedAfterSettlement =
      existing?.phase === BillingDunningPhase.CLEARED ||
      existing?.phase === BillingDunningPhase.NONE;
    const anchorWasNew = existing?.graceAnchorAt == null || reopenedAfterSettlement;
    const anchorAt = anchorWasNew
      ? startOfUtcCalendarDay(observedAt)
      : existing!.graceAnchorAt!;

    const productiveSuspendedAt = anchorWasNew
      ? isOpd01ProductiveSuspensionDue(anchorAt, observedAt)
        ? observedAt
        : null
      : (existing?.productiveSuspendedAt ??
        (isOpd01ProductiveSuspensionDue(anchorAt, observedAt) ? observedAt : null));

    const phase: BillingDunningPhase = productiveSuspendedAt
      ? BillingDunningPhase.SUSPENDED
      : BillingDunningPhase.IN_GRACE;

    const row = await db.billingSubscriptionDunningState.upsert({
      where: { billingSubscriptionId: input.billingSubscriptionId },
      create: {
        organizationId: input.organizationId,
        billingSubscriptionId: input.billingSubscriptionId,
        phase,
        graceAnchorAt: anchorAt,
        lastFailureObservedAt: observedAt,
        productiveSuspendedAt,
      },
      update: {
        phase,
        lastFailureObservedAt: observedAt,
        clearedAt: null,
        ...(anchorWasNew
          ? {
              graceAnchorAt: anchorAt,
              productiveSuspendedAt,
            }
          : productiveSuspendedAt && !existing?.productiveSuspendedAt
            ? { productiveSuspendedAt }
            : {}),
      },
    });

    const claimedDay0 = await this.tryClaimReminderMilestone({
      organizationId: input.organizationId,
      billingSubscriptionId: input.billingSubscriptionId,
      milestoneDay: 0,
      asOf: observedAt,
      tx: input.tx,
    });

    if (claimedDay0.newlyClaimed) {
      this.logger.log(
        `OPD-01 day-0 milestone claimed sub=${input.billingSubscriptionId} key=${claimedDay0.idempotencyKey}`,
      );
    }

    const snapshot = this.toSnapshot(row, observedAt);
    if (input.ingressIdempotencyKey) {
      this.logger.debug(
        `OPD-01 payment failure observed sub=${input.billingSubscriptionId} ingress=${input.ingressIdempotencyKey}`,
      );
    }

    return { applied: true, anchorSet: anchorWasNew, snapshot };
  }

  async onSettlementObserved(input: {
    organizationId: string;
    billingSubscriptionId: string;
    observedAt?: Date;
    tx?: Prisma.TransactionClient;
  }): Promise<{ applied: boolean }> {
    if (!this.isFeatureActive()) {
      return { applied: false };
    }

    const observedAt = input.observedAt ?? new Date();
    const db = input.tx ?? this.prisma;

    const existing = await db.billingSubscriptionDunningState.findUnique({
      where: { billingSubscriptionId: input.billingSubscriptionId },
    });
    if (!existing) {
      return { applied: false };
    }
    if (existing.organizationId !== input.organizationId) {
      throw new ForbiddenException('Dunning state organization mismatch');
    }

    await db.billingSubscriptionDunningState.update({
      where: { billingSubscriptionId: input.billingSubscriptionId },
      data: {
        phase: BillingDunningPhase.CLEARED,
        clearedAt: observedAt,
        productiveSuspendedAt: null,
      },
    });

    return { applied: true };
  }

  async resolveSnapshot(
    billingSubscriptionId: string,
    asOf: Date = new Date(),
  ): Promise<Opd01DunningSnapshot | null> {
    const row = await this.prisma.billingSubscriptionDunningState.findUnique({
      where: { billingSubscriptionId },
    });
    if (!row || row.phase === BillingDunningPhase.NONE) {
      return null;
    }
    return this.toSnapshot(row, asOf);
  }

  async tryClaimReminderMilestone(input: {
    organizationId: string;
    billingSubscriptionId: string;
    milestoneDay: Opd01ReminderMilestoneDay;
    asOf?: Date;
    tx?: Prisma.TransactionClient;
  }): Promise<ClaimReminderMilestoneResult> {
    const asOf = input.asOf ?? new Date();
    const idempotencyKey = buildOpd01ReminderIdempotencyKey({
      organizationId: input.organizationId,
      billingSubscriptionId: input.billingSubscriptionId,
      milestoneDay: input.milestoneDay,
    });

    const state = await (input.tx ?? this.prisma).billingSubscriptionDunningState.findUnique({
      where: { billingSubscriptionId: input.billingSubscriptionId },
    });
    if (!state?.graceAnchorAt) {
      return { milestoneDay: input.milestoneDay, idempotencyKey, newlyClaimed: false };
    }

    if (
      calendarDaysSinceGraceAnchor(state.graceAnchorAt, asOf) < input.milestoneDay
    ) {
      return { milestoneDay: input.milestoneDay, idempotencyKey, newlyClaimed: false };
    }

    const db = input.tx ?? this.prisma;
    try {
      await db.billingDunningReminderMilestone.create({
        data: {
          organizationId: input.organizationId,
          billingSubscriptionId: input.billingSubscriptionId,
          milestoneDay: input.milestoneDay,
          idempotencyKey,
        },
      });
      return { milestoneDay: input.milestoneDay, idempotencyKey, newlyClaimed: true };
    } catch (error) {
      const prismaCode =
        error instanceof Prisma.PrismaClientKnownRequestError
          ? error.code
          : (error as { code?: string }).code;
      if (prismaCode === 'P2002') {
        return { milestoneDay: input.milestoneDay, idempotencyKey, newlyClaimed: false };
      }
      throw error;
    }
  }

  async claimAllDueReminderMilestones(input: {
    organizationId: string;
    billingSubscriptionId: string;
    asOf?: Date;
  }): Promise<ClaimReminderMilestoneResult[]> {
    const asOf = input.asOf ?? new Date();
    const state = await this.prisma.billingSubscriptionDunningState.findUnique({
      where: { billingSubscriptionId: input.billingSubscriptionId },
    });
    if (!state?.graceAnchorAt || state.organizationId !== input.organizationId) {
      return [];
    }

    const dueDays = listOpd01MilestonesDueForCalendarDay(state.graceAnchorAt, asOf);
    const results: ClaimReminderMilestoneResult[] = [];
    for (const milestoneDay of dueDays) {
      results.push(
        await this.tryClaimReminderMilestone({
          organizationId: input.organizationId,
          billingSubscriptionId: input.billingSubscriptionId,
          milestoneDay,
          asOf,
        }),
      );
    }
    return results;
  }

  private toSnapshot(
    row: {
      organizationId: string;
      billingSubscriptionId: string;
      phase: BillingDunningPhase;
      graceAnchorAt: Date | null;
      productiveSuspendedAt: Date | null;
    },
    asOf: Date,
  ): Opd01DunningSnapshot {
    const anchor = row.graceAnchorAt;
    const calendarDayOffset =
      anchor != null ? calendarDaysSinceGraceAnchor(anchor, asOf) : null;
    const productiveSuspensionDue =
      anchor != null ? isOpd01ProductiveSuspensionDue(anchor, asOf) : false;
    const graceEnds = anchor != null ? gracePeriodEndsAtFromAnchor(anchor) : null;
    const inProductiveGrace =
      anchor != null &&
      asOf.getTime() < (graceEnds?.getTime() ?? 0) &&
      row.phase !== BillingDunningPhase.CLEARED;

    return {
      organizationId: row.organizationId,
      billingSubscriptionId: row.billingSubscriptionId,
      active: row.phase === BillingDunningPhase.IN_GRACE || row.phase === BillingDunningPhase.SUSPENDED,
      phase: row.phase,
      graceAnchorAt: anchor?.toISOString() ?? null,
      gracePeriodEndsAt: graceEnds?.toISOString() ?? null,
      calendarDayOffset,
      productiveSuspensionDue,
      inProductiveGrace,
      standardGraceCalendarDays: OPD01_STANDARD_GRACE_CALENDAR_DAYS,
    };
  }
}