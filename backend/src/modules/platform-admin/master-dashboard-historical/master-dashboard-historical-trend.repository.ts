import { Injectable } from '@nestjs/common';
import { PlatformDashboardHistoricalBucketGrain, Prisma } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import type { MasterDashboardHistoricalBucketGrain } from '../../../synq/master-dashboard/historical/master-dashboard-historical-bucketing';

export type HistoricalTrendAggregateRow = {
  bucketStartUtc: Date;
  bucketEndUtc: Date;
  reportingTimeZone: string;
  factCount: number;
  valueJson: Prisma.JsonValue;
};

@Injectable()
export class MasterDashboardHistoricalTrendRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listAggregateSeries(params: {
    organizationId: string;
    factType: string;
    subjectId: string;
    bucketGrain: MasterDashboardHistoricalBucketGrain;
    bucketStartUtcFrom: Date;
    bucketStartUtcTo: Date;
    limit: number;
  }): Promise<HistoricalTrendAggregateRow[]> {
    const grain = params.bucketGrain as PlatformDashboardHistoricalBucketGrain;
    return this.prisma.platformDashboardHistoricalAggregate.findMany({
      where: {
        organizationId: params.organizationId,
        factType: params.factType,
        subjectId: params.subjectId,
        bucketGrain: grain,
        bucketStartUtc: {
          gte: params.bucketStartUtcFrom,
          lte: params.bucketStartUtcTo,
        },
      },
      orderBy: { bucketStartUtc: 'asc' },
      take: params.limit,
      select: {
        bucketStartUtc: true,
        bucketEndUtc: true,
        reportingTimeZone: true,
        factCount: true,
        valueJson: true,
      },
    });
  }
}