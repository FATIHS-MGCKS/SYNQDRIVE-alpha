import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from '@shared/database/prisma.module';
import { RedisModule } from '@shared/redis/redis.module';
import { HealthModule } from '../../health/health.module';
import { DimoModule } from '../../dimo/dimo.module';
import { MasterDashboardReadModelCacheService } from './cache';
import { MasterDashboardExecutiveKpiReader } from './executive/master-dashboard-executive-kpi.reader';
import { MasterDashboardFleetSectionReader } from './fleet/master-dashboard-fleet-section.reader';
import { MasterDashboardIdentitiesSectionReader } from './identities/master-dashboard-identities-section.reader';
import { MasterDashboardOrganizationsSectionReader } from './organizations/master-dashboard-organizations-section.reader';
import { MasterDashboardReadModelComposer } from './master-dashboard-read-model.composer';
import { MasterDashboardConnectivitySectionReader } from './readers/master-dashboard-connectivity-section.reader';

@Module({
  imports: [ConfigModule, PrismaModule, RedisModule, HealthModule, DimoModule],
  providers: [
    MasterDashboardConnectivitySectionReader,
    MasterDashboardExecutiveKpiReader,
    MasterDashboardOrganizationsSectionReader,
    MasterDashboardIdentitiesSectionReader,
    MasterDashboardFleetSectionReader,
    MasterDashboardReadModelCacheService,
    MasterDashboardReadModelComposer,
  ],
  exports: [MasterDashboardReadModelComposer, MasterDashboardReadModelCacheService],
})
export class MasterDashboardReadModelModule {}