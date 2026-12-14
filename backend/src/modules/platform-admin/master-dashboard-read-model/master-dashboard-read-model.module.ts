import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from '@shared/database/prisma.module';
import { RedisModule } from '@shared/redis/redis.module';
import { HealthModule } from '../../health/health.module';
import { DimoModule } from '../../dimo/dimo.module';
import { ObservabilityModule } from '../../observability/observability.module';
import { MasterDashboardActionCenterSectionReader } from './action-center/master-dashboard-action-center-section.reader';
import { MasterDashboardProcessingSectionReader } from './processing/master-dashboard-processing-section.reader';
import { MasterDashboardReadModelCacheService } from './cache';
import { MasterDashboardExecutiveKpiReader } from './executive/master-dashboard-executive-kpi.reader';
import { MasterDashboardFinancialSectionReader } from './financial/master-dashboard-financial-section.reader';
import { MasterDashboardFleetSectionReader } from './fleet/master-dashboard-fleet-section.reader';
import { MasterDashboardIdentitiesSectionReader } from './identities/master-dashboard-identities-section.reader';
import { MasterDashboardOrganizationsSectionReader } from './organizations/master-dashboard-organizations-section.reader';
import { MasterDashboardReadModelComposer } from './master-dashboard-read-model.composer';
import { MasterDashboardConnectivitySectionReader } from './readers/master-dashboard-connectivity-section.reader';
import { BillingDashboardKpiBlockedExternalAdapter } from './ports/billing-dashboard-kpi.blocked-external.adapter';
import { BillingDashboardKpiReadController } from './ports/billing-dashboard-kpi-read.controller';
import { BILLING_DASHBOARD_KPI_PORT } from './ports/billing-dashboard-kpi.port';

@Module({
  imports: [ConfigModule, PrismaModule, RedisModule, HealthModule, DimoModule, ObservabilityModule],
  controllers: [BillingDashboardKpiReadController],
  providers: [
    MasterDashboardConnectivitySectionReader,
    MasterDashboardExecutiveKpiReader,
    MasterDashboardOrganizationsSectionReader,
    MasterDashboardIdentitiesSectionReader,
    MasterDashboardFleetSectionReader,
    MasterDashboardFinancialSectionReader,
    MasterDashboardActionCenterSectionReader,
    MasterDashboardProcessingSectionReader,
    MasterDashboardReadModelCacheService,
    MasterDashboardReadModelComposer,
    BillingDashboardKpiBlockedExternalAdapter,
    {
      provide: BILLING_DASHBOARD_KPI_PORT,
      useExisting: BillingDashboardKpiBlockedExternalAdapter,
    },
  ],
  exports: [MasterDashboardReadModelComposer, MasterDashboardReadModelCacheService, BILLING_DASHBOARD_KPI_PORT],
})
export class MasterDashboardReadModelModule {}