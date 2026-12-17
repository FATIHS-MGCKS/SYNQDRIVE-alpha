import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import {
  MASTER_DASHBOARD_HISTORICAL_RETENTION_DELETE_BATCH_SIZE,
  MASTER_DASHBOARD_PII_HISTORICAL_FACT_TYPES,
} from '../../../synq/master-dashboard/historical/master-dashboard-historical-retention.policy';

export type HistoricalRetentionPurgeReport = {
  aggregatesDeleted: number;
  piiFactsDeleted: number;
  operationalFactsDeleted: number;
};

@Injectable()
export class MasterDashboardHistoricalRetentionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async deleteExpiredAggregates(params: {
    bucketStartUtcBefore: Date;
    batchSize?: number;
  }): Promise<number> {
    const batchSize =
      params.batchSize ?? MASTER_DASHBOARD_HISTORICAL_RETENTION_DELETE_BATCH_SIZE;
    const ids = await this.prisma.platformDashboardHistoricalAggregate.findMany({
      where: { bucketStartUtc: { lt: params.bucketStartUtcBefore } },
      select: { id: true },
      take: batchSize,
    });
    if (ids.length === 0) return 0;
    const result = await this.prisma.platformDashboardHistoricalAggregate.deleteMany({
      where: { id: { in: ids.map((r) => r.id) } },
    });
    return result.count;
  }

  async deleteExpiredPiiFacts(params: {
    observedAtUtcBefore: Date;
    batchSize?: number;
  }): Promise<number> {
    const batchSize =
      params.batchSize ?? MASTER_DASHBOARD_HISTORICAL_RETENTION_DELETE_BATCH_SIZE;
    const ids = await this.prisma.platformDashboardHistoricalFact.findMany({
      where: {
        observedAtUtc: { lt: params.observedAtUtcBefore },
        OR: [
          { factType: { in: [...MASTER_DASHBOARD_PII_HISTORICAL_FACT_TYPES] } },
          { factType: { contains: '.pii.' } },
        ],
      },
      select: { id: true },
      take: batchSize,
    });
    if (ids.length === 0) return 0;
    const result = await this.prisma.platformDashboardHistoricalFact.deleteMany({
      where: { id: { in: ids.map((r) => r.id) } },
    });
    return result.count;
  }

  async deleteExpiredOperationalFacts(params: {
    observedAtUtcBefore: Date;
    batchSize?: number;
  }): Promise<number> {
    const batchSize =
      params.batchSize ?? MASTER_DASHBOARD_HISTORICAL_RETENTION_DELETE_BATCH_SIZE;
    const ids = await this.prisma.platformDashboardHistoricalFact.findMany({
      where: {
        observedAtUtc: { lt: params.observedAtUtcBefore },
        NOT: {
          OR: [
            { factType: { in: [...MASTER_DASHBOARD_PII_HISTORICAL_FACT_TYPES] } },
            { factType: { contains: '.pii.' } },
          ],
        },
      },
      select: { id: true },
      take: batchSize,
    });
    if (ids.length === 0) return 0;
    const result = await this.prisma.platformDashboardHistoricalFact.deleteMany({
      where: { id: { in: ids.map((r) => r.id) } },
    });
    return result.count;
  }

  /** P7-PRIV-01: explicit org-scoped erasure (GDPR hook; also satisfied by org cascade on hard-delete). */
  async eraseOrganizationHistoricalData(organizationId: string): Promise<HistoricalRetentionPurgeReport> {
    const [aggregatesDeleted, factsDeleted] = await this.prisma.$transaction([
      this.prisma.platformDashboardHistoricalAggregate.deleteMany({ where: { organizationId } }),
      this.prisma.platformDashboardHistoricalFact.deleteMany({ where: { organizationId } }),
    ]);
    return {
      aggregatesDeleted: aggregatesDeleted.count,
      piiFactsDeleted: factsDeleted.count,
      operationalFactsDeleted: 0,
    };
  }

  async createPurgeRun(params: {
    organizationId?: string | null;
    trigger: string;
    dryRun: boolean;
    status: string;
    report: Prisma.InputJsonValue;
    completedAt?: Date | null;
  }): Promise<void> {
    await this.prisma.platformDashboardHistoricalRetentionPurgeRun.create({
      data: {
        organizationId: params.organizationId ?? null,
        trigger: params.trigger,
        dryRun: params.dryRun,
        status: params.status,
        report: params.report,
        completedAt: params.completedAt ?? new Date(),
      },
    });
  }
}