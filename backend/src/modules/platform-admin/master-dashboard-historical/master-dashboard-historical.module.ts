import { Module } from '@nestjs/common';
import { SchedulerLeaderElectionModule } from '@shared/scheduler-leader/scheduler-leader-election.module';
import { PrismaModule } from '@shared/database/prisma.module';
import { MasterDashboardHistoricalAggregationRepository } from './master-dashboard-historical-aggregation.repository';
import { MasterDashboardHistoricalAggregationProcessorService } from './master-dashboard-historical-aggregation.processor.service';
import { MasterDashboardHistoricalAggregationSchedulerService } from './master-dashboard-historical-aggregation.scheduler.service';
import { MasterDashboardHistoricalRetentionRepository } from './master-dashboard-historical-retention.repository';
import { MasterDashboardHistoricalRetentionProcessorService } from './master-dashboard-historical-retention.processor.service';
import { MasterDashboardHistoricalRetentionSchedulerService } from './master-dashboard-historical-retention.scheduler.service';

@Module({
  imports: [PrismaModule, SchedulerLeaderElectionModule],
  providers: [
    MasterDashboardHistoricalAggregationRepository,
    MasterDashboardHistoricalAggregationProcessorService,
    MasterDashboardHistoricalAggregationSchedulerService,
    MasterDashboardHistoricalRetentionRepository,
    MasterDashboardHistoricalRetentionProcessorService,
    MasterDashboardHistoricalRetentionSchedulerService,
  ],
  exports: [
    MasterDashboardHistoricalAggregationProcessorService,
    MasterDashboardHistoricalRetentionProcessorService,
  ],
})
export class MasterDashboardHistoricalModule {}