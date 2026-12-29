import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import prsAiBudgetConfig from '@config/prs-ai-budget.config';
import { PrismaService } from '@shared/database/prisma.service';
import { RedisService } from '@shared/redis/redis.service';
import {
  PRS_AI_BUDGET_ERROR_CODES,
  PrsAiBudgetException,
} from './prs-ai-budget.errors';
import { utcCalendarPeriod } from './prs-ai-budget.money';
import type {
  PrsAiBudgetPeriodStatus,
  PrsAiBudgetReservationResult,
} from './prs-ai-budget.types';

@Injectable()
export class PrsAiBudgetService {
  private readonly logger = new Logger(PrsAiBudgetService.name);

  constructor(
    @Inject(prsAiBudgetConfig.KEY)
    private readonly config: ConfigType<typeof prsAiBudgetConfig>,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  isLedgerOperational(): boolean {
    return (
      this.config.ledgerEnabled && this.config.monthlyBudgetEurMicros > 0n
    );
  }

  assertLedgerOperational(): void {
    if (!this.isLedgerOperational()) {
      throw new PrsAiBudgetException(PRS_AI_BUDGET_ERROR_CODES.AI_BUDGET_DISABLED);
    }
  }

  async getPeriodStatus(at = new Date()): Promise<PrsAiBudgetPeriodStatus> {
    const { year, month } = utcCalendarPeriod(at);
    const ledgerEnabled = this.isLedgerOperational();
    const period = ledgerEnabled
      ? await this.prisma.prsAiBudgetPeriod.findUnique({
          where: {
            namespace_periodYear_periodMonth: {
              namespace: this.config.namespace,
              periodYear: year,
              periodMonth: month,
            },
          },
        })
      : null;

    const consumed = period?.consumedEurMicros ?? 0n;
    const reserved = period?.reservedEurMicros ?? 0n;
    const committed = consumed + reserved;

    return {
      namespace: this.config.namespace,
      periodYear: year,
      periodMonth: month,
      ledgerEnabled,
      monthlyBudgetEurMicros: this.config.monthlyBudgetEurMicros.toString(),
      consumedEurMicros: consumed.toString(),
      reservedEurMicros: reserved.toString(),
      totalCommittedEurMicros: committed.toString(),
      admissionLimitEurMicros: this.config.admissionLimitEurMicros.toString(),
      warningThresholdEurMicros: this.config.warningThresholdEurMicros.toString(),
      atWarningThreshold:
        ledgerEnabled && committed >= this.config.warningThresholdEurMicros,
      admissionBlocked:
        ledgerEnabled && committed >= this.config.admissionLimitEurMicros,
    };
  }

  async reserveEstimatedCost(input: {
    reservationToken: string;
    estimatedEurMicros: bigint;
  }): Promise<PrsAiBudgetReservationResult> {
    this.assertLedgerOperational();
    if (input.estimatedEurMicros <= 0n) {
      throw new PrsAiBudgetException(
        PRS_AI_BUDGET_ERROR_CODES.PRS_BUDGET_EXHAUSTED,
        'estimated cost must be positive',
      );
    }

    const token = input.reservationToken.trim();
    if (!token) {
      throw new PrsAiBudgetException(
        PRS_AI_BUDGET_ERROR_CODES.PRS_BUDGET_EXHAUSTED,
        'reservation token required',
      );
    }

    const existing = await this.prisma.prsAiBudgetReservation.findUnique({
      where: { reservationToken: token },
    });
    if (existing) {
      return this.mapReservation(existing, true);
    }

    const { year, month } = utcCalendarPeriod();
    const lockKey = `prs:budget:reserve:${this.config.namespace}:${year}-${month}`;
    const lockValue = `${token}:${Date.now()}`;
    const acquired = await this.acquireRedisLock(lockKey, lockValue);
    if (!acquired) {
      await this.sleep(25);
      const raced = await this.prisma.prsAiBudgetReservation.findUnique({
        where: { reservationToken: token },
      });
      if (raced) {
        return this.mapReservation(raced, true);
      }
      throw new PrsAiBudgetException(
        PRS_AI_BUDGET_ERROR_CODES.PRS_BUDGET_EXHAUSTED,
        'budget reservation lock contention',
      );
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const replay = await tx.prsAiBudgetReservation.findUnique({
          where: { reservationToken: token },
        });
        if (replay) {
          return this.mapReservation(replay, true);
        }

        const period = await this.ensurePeriod(tx, year, month);
        const nextReserved = period.reservedEurMicros + input.estimatedEurMicros;
        const headroom =
          this.config.admissionLimitEurMicros -
          period.consumedEurMicros -
          period.reservedEurMicros;
        if (input.estimatedEurMicros > headroom) {
          throw new PrsAiBudgetException(
            PRS_AI_BUDGET_ERROR_CODES.PRS_BUDGET_EXHAUSTED,
          );
        }

        const updated = await tx.prsAiBudgetPeriod.update({
          where: { id: period.id, version: period.version },
          data: {
            reservedEurMicros: nextReserved,
            version: { increment: 1 },
          },
        });

        const reservation = await tx.prsAiBudgetReservation.create({
          data: {
            periodId: updated.id,
            reservationToken: token,
            estimatedEurMicros: input.estimatedEurMicros,
          },
        });

        return this.mapReservation(reservation, false);
      });
    } finally {
      await this.releaseRedisLock(lockKey, lockValue);
    }
  }

  async reconcileActual(input: {
    reservationToken: string;
    actualEurMicros: bigint;
  }): Promise<PrsAiBudgetReservationResult> {
    this.assertLedgerOperational();
    if (input.actualEurMicros < 0n) {
      throw new PrsAiBudgetException(
        PRS_AI_BUDGET_ERROR_CODES.PRS_BUDGET_RESERVATION_NOT_ACTIVE,
        'actual cost cannot be negative',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const reservation = await tx.prsAiBudgetReservation.findUnique({
        where: { reservationToken: input.reservationToken.trim() },
        include: { period: true },
      });
      if (!reservation) {
        throw new PrsAiBudgetException(
          PRS_AI_BUDGET_ERROR_CODES.PRS_BUDGET_RESERVATION_NOT_FOUND,
        );
      }
      if (reservation.status === 'RECONCILED') {
        return this.mapReservation(reservation, true);
      }
      if (reservation.status !== 'ACTIVE') {
        throw new PrsAiBudgetException(
          PRS_AI_BUDGET_ERROR_CODES.PRS_BUDGET_RESERVATION_NOT_ACTIVE,
        );
      }

      const actual = input.actualEurMicros;
      const releaseFromReserve = reservation.estimatedEurMicros;

      await tx.prsAiBudgetPeriod.update({
        where: { id: reservation.periodId, version: reservation.period.version },
        data: {
          reservedEurMicros: { decrement: releaseFromReserve },
          consumedEurMicros: { increment: actual },
          version: { increment: 1 },
        },
      });

      const updated = await tx.prsAiBudgetReservation.update({
        where: { id: reservation.id },
        data: {
          status: 'RECONCILED',
          consumedEurMicros: actual,
        },
      });

      return this.mapReservation(updated, false);
    });
  }

  async releaseReservation(input: {
    reservationToken: string;
  }): Promise<PrsAiBudgetReservationResult> {
    this.assertLedgerOperational();

    return this.prisma.$transaction(async (tx) => {
      const reservation = await tx.prsAiBudgetReservation.findUnique({
        where: { reservationToken: input.reservationToken.trim() },
        include: { period: true },
      });
      if (!reservation) {
        throw new PrsAiBudgetException(
          PRS_AI_BUDGET_ERROR_CODES.PRS_BUDGET_RESERVATION_NOT_FOUND,
        );
      }
      if (reservation.status === 'RELEASED') {
        return this.mapReservation(reservation, true);
      }
      if (reservation.status !== 'ACTIVE') {
        throw new PrsAiBudgetException(
          PRS_AI_BUDGET_ERROR_CODES.PRS_BUDGET_RESERVATION_NOT_ACTIVE,
        );
      }

      await tx.prsAiBudgetPeriod.update({
        where: { id: reservation.periodId, version: reservation.period.version },
        data: {
          reservedEurMicros: { decrement: reservation.estimatedEurMicros },
          version: { increment: 1 },
        },
      });

      const updated = await tx.prsAiBudgetReservation.update({
        where: { id: reservation.id },
        data: { status: 'RELEASED' },
      });

      return this.mapReservation(updated, false);
    });
  }

  private async ensurePeriod(
    tx: Prisma.TransactionClient,
    year: number,
    month: number,
  ) {
    return tx.prsAiBudgetPeriod.upsert({
      where: {
        namespace_periodYear_periodMonth: {
          namespace: this.config.namespace,
          periodYear: year,
          periodMonth: month,
        },
      },
      create: {
        namespace: this.config.namespace,
        periodYear: year,
        periodMonth: month,
      },
      update: {},
    });
  }

  private mapReservation(
    row: {
      reservationToken: string;
      periodId: string;
      status: 'ACTIVE' | 'RECONCILED' | 'RELEASED';
      estimatedEurMicros: bigint;
      consumedEurMicros: bigint;
    },
    idempotentReplay: boolean,
  ): PrsAiBudgetReservationResult {
    return {
      reservationToken: row.reservationToken,
      periodId: row.periodId,
      status: row.status,
      estimatedEurMicros: row.estimatedEurMicros.toString(),
      consumedEurMicros: row.consumedEurMicros.toString(),
      idempotentReplay,
    };
  }

  private async acquireRedisLock(key: string, value: string): Promise<boolean> {
    try {
      const result = await this.redis.set(key, value, 'PX', this.config.redisLockTtlMs, 'NX');
      return result === 'OK';
    } catch (err: unknown) {
      this.logger.warn(
        `PRS budget redis lock failed — proceeding without lock: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
      return true;
    }
  }

  private async releaseRedisLock(key: string, value: string): Promise<void> {
    const script = `
      if redis.call('GET', KEYS[1]) == ARGV[1] then
        return redis.call('DEL', KEYS[1])
      end
      return 0
    `;
    try {
      await this.redis.eval(script, 1, key, value);
    } catch {
      /* ignore lock release failures */
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}