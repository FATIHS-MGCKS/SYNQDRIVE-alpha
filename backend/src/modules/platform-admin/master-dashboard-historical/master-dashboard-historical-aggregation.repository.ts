import { Injectable } from '@nestjs/common';
import { PlatformDashboardHistoricalBucketGrain, Prisma } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import type { MasterDashboardHistoricalAggregateValueV1 } from '../../../synq/master-dashboard/historical/master-dashboard-historical-aggregation.compute';
import type { MasterDashboardHistoricalBucketGrain } from '../../../synq/master-dashboard/historical/master-dashboard-historical-bucketing';

export type HistoricalAggregateUpsertKey = {
  organizationId: string;
  factType: string;
  subjectId: string;
  bucketGrain: MasterDashboardHistoricalBucketGrain;
  bucketStartUtc: Date;
  bucketEndUtc: Date;
  reportingTimeZone: string;
  factCount: number;
  value: MasterDashboardHistoricalAggregateValueV1;
};

@Injectable()
export class MasterDashboardHistoricalAggregationRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listFactsInBucket(params: {
    organizationId: string;
    factType: string;
    subjectId: string;
    bucketStartUtc: Date;
    bucketEndUtc: Date;
  }): Promise<Array<{ valueJson: Prisma.JsonValue }>> {
    return this.prisma.platformDashboardHistoricalFact.findMany({
      where: {
        organizationId: params.organizationId,
        factType: params.factType,
        subjectId: params.subjectId,
        observedAtUtc: {
          gte: params.bucketStartUtc,
          lte: params.bucketEndUtc,
        },
      },
      select: { valueJson: true },
    });
  }

  async listDistinctSeriesInBucket(params: {
    bucketStartUtc: Date;
    bucketEndUtc: Date;
  }): Promise<
    Array<{
      organizationId: string;
      factType: string;
      subjectId: string;
      reportingTimeZone: string;
    }>
  > {
    const rows = await this.prisma.platformDashboardHistoricalFact.findMany({
      where: {
        observedAtUtc: {
          gte: params.bucketStartUtc,
          lte: params.bucketEndUtc,
        },
      },
      select: {
        organizationId: true,
        factType: true,
        subjectId: true,
        reportingTimeZone: true,
      },
      distinct: ['organizationId', 'factType', 'subjectId', 'reportingTimeZone'],
    });
    return rows;
  }

  async upsertAggregate(key: HistoricalAggregateUpsertKey): Promise<void> {
    const grain = key.bucketGrain as PlatformDashboardHistoricalBucketGrain;
    await this.prisma.platformDashboardHistoricalAggregate.upsert({
      where: {
        organizationId_factType_subjectId_bucketGrain_bucketStartUtc: {
          organizationId: key.organizationId,
          factType: key.factType,
          subjectId: key.subjectId,
          bucketGrain: grain,
          bucketStartUtc: key.bucketStartUtc,
        },
      },
      create: {
        organizationId: key.organizationId,
        factType: key.factType,
        subjectId: key.subjectId,
        bucketGrain: grain,
        bucketStartUtc: key.bucketStartUtc,
        bucketEndUtc: key.bucketEndUtc,
        reportingTimeZone: key.reportingTimeZone,
        factCount: key.factCount,
        valueJson: key.value as unknown as Prisma.InputJsonValue,
      },
      update: {
        bucketEndUtc: key.bucketEndUtc,
        reportingTimeZone: key.reportingTimeZone,
        factCount: key.factCount,
        valueJson: key.value as unknown as Prisma.InputJsonValue,
      },
    });
  }

  async touchCheckpoint(jobKey: string, lastBucketStartUtc: Date): Promise<void> {
    await this.prisma.platformDashboardHistoricalAggCheckpoint.upsert({
      where: { jobKey },
      create: { jobKey, lastBucketStartUtc },
      update: { lastBucketStartUtc },
    });
  }

  async getCheckpointLastBucketStart(jobKey: string): Promise<Date | null> {
    const row = await this.prisma.platformDashboardHistoricalAggCheckpoint.findUnique({
      where: { jobKey },
      select: { lastBucketStartUtc: true },
    });
    return row?.lastBucketStartUtc ?? null;
  }

  async countFactsInObservedWindow(params: {
    bucketStartUtc: Date;
    bucketEndUtc: Date;
  }): Promise<number> {
    return this.prisma.platformDashboardHistoricalFact.count({
      where: {
        observedAtUtc: {
          gte: params.bucketStartUtc,
          lte: params.bucketEndUtc,
        },
      },
    });
  }

  async earliestFactObservedAtUtc(): Promise<Date | null> {
    const row = await this.prisma.platformDashboardHistoricalFact.findFirst({
      orderBy: { observedAtUtc: 'asc' },
      select: { observedAtUtc: true },
    });
    return row?.observedAtUtc ?? null;
  }
}