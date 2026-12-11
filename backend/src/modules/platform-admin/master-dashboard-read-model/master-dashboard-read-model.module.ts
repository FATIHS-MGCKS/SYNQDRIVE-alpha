import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { RedisModule } from '@shared/redis/redis.module';
import { HealthModule } from '../../health/health.module';
import { DimoModule } from '../../dimo/dimo.module';
import { MasterDashboardReadModelCacheService } from './cache';
import { MasterDashboardReadModelComposer } from './master-dashboard-read-model.composer';
import { MasterDashboardConnectivitySectionReader } from './readers/master-dashboard-connectivity-section.reader';

@Module({
  imports: [ConfigModule, RedisModule, HealthModule, DimoModule],
  providers: [
    MasterDashboardConnectivitySectionReader,
    MasterDashboardReadModelCacheService,
    MasterDashboardReadModelComposer,
  ],
  exports: [MasterDashboardReadModelComposer, MasterDashboardReadModelCacheService],
})
export class MasterDashboardReadModelModule {}