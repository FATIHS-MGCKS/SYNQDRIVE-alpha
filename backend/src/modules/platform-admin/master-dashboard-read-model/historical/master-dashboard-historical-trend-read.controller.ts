import {
  BadRequestException,
  Controller,
  Get,
  Query,
  UseGuards,
} from '@nestjs/common';
import { MasterBillingGuard } from '@shared/auth/master-billing.guard';
import { RequireMasterBilling } from '@shared/decorators/require-master-billing.decorator';
import type { MasterDashboardHistoricalBucketGrain } from '../../../../synq/master-dashboard/historical/master-dashboard-historical-bucketing';
import { MasterDashboardHistoricalTrendService } from '../../master-dashboard-historical/master-dashboard-historical-trend.service';

const BUCKET_GRAINS: MasterDashboardHistoricalBucketGrain[] = ['DAILY', 'MONTHLY'];

function parseIsoInstant(value: string, field: string): Date {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) {
    throw new BadRequestException(`Invalid ${field}: expected ISO-8601 instant`);
  }
  return d;
}

/** P7-PR5 — read-only historical trend series (master-billing delegate or MASTER_ADMIN). */
@Controller('admin/dashboard/read-model/v2/historical/trend')
@UseGuards(MasterBillingGuard)
export class MasterDashboardHistoricalTrendReadController {
  constructor(private readonly trendService: MasterDashboardHistoricalTrendService) {}

  @Get()
  @RequireMasterBilling()
  async getTrend(
    @Query('organizationId') organizationId: string,
    @Query('factType') factType: string,
    @Query('subjectId') subjectId: string,
    @Query('bucketGrain') bucketGrain: string,
    @Query('from') from: string,
    @Query('to') to: string,
  ) {
    if (!organizationId?.trim()) throw new BadRequestException('organizationId is required');
    if (!factType?.trim()) throw new BadRequestException('factType is required');
    if (!subjectId?.trim()) throw new BadRequestException('subjectId is required');
    if (!BUCKET_GRAINS.includes(bucketGrain as MasterDashboardHistoricalBucketGrain)) {
      throw new BadRequestException('bucketGrain must be DAILY or MONTHLY');
    }
    if (!from?.trim() || !to?.trim()) {
      throw new BadRequestException('from and to are required (ISO-8601 UTC instants)');
    }
    return this.trendService.getTrendSeries({
      organizationId: organizationId.trim(),
      factType: factType.trim(),
      subjectId: subjectId.trim(),
      bucketGrain: bucketGrain as MasterDashboardHistoricalBucketGrain,
      from: parseIsoInstant(from.trim(), 'from'),
      to: parseIsoInstant(to.trim(), 'to'),
    });
  }
}