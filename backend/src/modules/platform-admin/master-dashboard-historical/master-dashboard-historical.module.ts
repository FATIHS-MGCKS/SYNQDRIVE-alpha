import { Module } from '@nestjs/common';
import { SchedulerLeaderElectionModule } from '@shared/scheduler-leader/scheduler-leader-election.module';
import { PrismaModule } from '@shared/database/prisma.module';
import { MasterDashboardHistoricalAggregationRepository } from './master-dashboard-historical-aggregation.repository';
import { MasterDashboardHistoricalAggregationProcessorService } from './master-dashboard-historical-aggregation.processor.service';
import { MasterDashboardHistoricalAggregationSchedulerService } from './master-dashboard-historical-aggregation.scheduler.service';
import { MasterDashboardHistoricalRetentionRepository } from './master-dashboard-historical-retention.repository';
import { MasterDashboardHistoricalRetentionProcessorService } from './master-dashboard-historical-retention.processor.service';
import { MasterDashboardHistoricalRetentionSchedulerService } from './master-dashboard-historical-retention.scheduler.service';
import { MasterDashboardHistoricalBackfillProcessorService } from './master-dashboard-historical-backfill.processor.service';
import { MasterDashboardHistoricalBackfillSchedulerService } from './master-dashboard-historical-backfill.scheduler.service';

@Module({
  imports: [PrismaModule, SchedulerLeaderElectionModule],
  providers: [
    MasterDashboardHistoricalAggregationRepository,
    MasterDashboardHistoricalAggregationProcessorService,
    MasterDashboardHistoricalAggregationSchedulerService,
    MasterDashboardHistoricalRetentionRepository,
    MasterDashboardHistoricalRetentionProcessorService,
    MasterDashboardHistoricalRetentionSchedulerService,
    MasterDashboardHistoricalBackfillProcessorService,
    MasterDashboardHistoricalBackfillSchedulerService,
  ],
  exports: [
    MasterDashboardHistoricalAggregationProcessorService,
    MasterDashboardHistoricalRetentionProcessorService,
    MasterDashboardHistoricalBackfillProcessorService,
  ],
})
export class MasterDashboardHistoricalModule {}