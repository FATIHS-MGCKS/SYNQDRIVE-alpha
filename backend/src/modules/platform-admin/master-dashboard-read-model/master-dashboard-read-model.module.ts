import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthModule } from '../../health/health.module';
import { DimoModule } from '../../dimo/dimo.module';
import { MasterDashboardReadModelComposer } from './master-dashboard-read-model.composer';
import { MasterDashboardConnectivitySectionReader } from './readers/master-dashboard-connectivity-section.reader';

@Module({
  imports: [ConfigModule, HealthModule, DimoModule],
  providers: [MasterDashboardConnectivitySectionReader, MasterDashboardReadModelComposer],
  exports: [MasterDashboardReadModelComposer],
})
export class MasterDashboardReadModelModule {}