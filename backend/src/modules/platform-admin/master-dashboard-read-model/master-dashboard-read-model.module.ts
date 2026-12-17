import { Module, forwardRef } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import dimoR9WebhookHealthConfig from '@config/dimo-r9-webhook-health.config';
import { PrismaModule } from '@shared/database/prisma.module';
import { RedisModule } from '@shared/redis/redis.module';
import { HealthModule } from '../../health/health.module';
import { DimoModule } from '../../dimo/dimo.module';
import { ObservabilityModule } from '../../observability/observability.module';
import { DimoR9WebhookHealthService } from '../dimo-r9-webhook-health/dimo-r9-webhook-health.service';
import { MasterDashboardActionCenterSectionReader } from './action-center/master-dashboard-action-center-section.reader';
import { MasterDashboardProcessingSectionReader } from './processing/master-dashboard-processing-section.reader';
import { MasterDashboardResilienceSectionReader } from './resilience/master-dashboard-resilience-section.reader';
import { PlatformOpsAlertmanagerService } from '../platform-ops-alertmanager.service';
import { MasterDashboardReadModelCacheService } from './cache';
import { MasterDashboardExecutiveKpiReader } from './executive/master-dashboard-executive-kpi.reader';
import { MasterDashboardFinancialSectionReader } from './financial/master-dashboard-financial-section.reader';
import { MasterDashboardFleetSectionReader } from './fleet/master-dashboard-fleet-section.reader';
import { MasterDashboardIdentitiesSectionReader } from './identities/master-dashboard-identities-section.reader';
import { MasterDashboardOrganizationsSectionReader } from './organizations/master-dashboard-organizations-section.reader';
import { MasterDashboardReadModelComposer } from './master-dashboard-read-model.composer';
import { MasterDashboardConnectivitySectionReader } from './readers/master-dashboard-connectivity-section.reader';
import { BillingModule } from '../../billing/billing.module';
import { BillingDashboardKpiProducerAdapter } from './ports/billing-dashboard-kpi-producer.adapter';
import { BillingDashboardKpiReadController } from './ports/billing-dashboard-kpi-read.controller';
import { BILLING_DASHBOARD_KPI_PORT } from './ports/billing-dashboard-kpi.port';
import { MASTER_DASHBOARD_INTEGRATION_SIGNAL_PORT } from './ports/integration-signal.port';
import { MasterDashboardIntegrationSignalProducerAdapter } from './ports/integration-signal-producer.adapter';
import { MasterDashboardHistoricalModule } from '../master-dashboard-historical/master-dashboard-historical.module';
import { MasterDashboardHistoricalTrendReadController } from './historical/master-dashboard-historical-trend-read.controller';

@Module({
  imports: [
    ConfigModule,
    ConfigModule.forFeature(dimoR9WebhookHealthConfig),
    PrismaModule,
    RedisModule,
    HealthModule,
    DimoModule,
    ObservabilityModule,
    forwardRef(() => BillingModule),
    MasterDashboardHistoricalModule,
  ],
  controllers: [BillingDashboardKpiReadController, MasterDashboardHistoricalTrendReadController],
  providers: [
    MasterDashboardConnectivitySectionReader,
    MasterDashboardExecutiveKpiReader,
    MasterDashboardOrganizationsSectionReader,
    MasterDashboardIdentitiesSectionReader,
    MasterDashboardFleetSectionReader,
    MasterDashboardFinancialSectionReader,
    MasterDashboardActionCenterSectionReader,
    MasterDashboardProcessingSectionReader,
    MasterDashboardResilienceSectionReader,
    PlatformOpsAlertmanagerService,
    MasterDashboardReadModelCacheService,
    MasterDashboardReadModelComposer,
    BillingDashboardKpiProducerAdapter,
    DimoR9WebhookHealthService,
    MasterDashboardIntegrationSignalProducerAdapter,
    {
      provide: BILLING_DASHBOARD_KPI_PORT,
      useExisting: BillingDashboardKpiProducerAdapter,
    },
    {
      provide: MASTER_DASHBOARD_INTEGRATION_SIGNAL_PORT,
      useExisting: MasterDashboardIntegrationSignalProducerAdapter,
    },
  ],
  exports: [
    MasterDashboardReadModelComposer,
    MasterDashboardReadModelCacheService,
    BILLING_DASHBOARD_KPI_PORT,
    MASTER_DASHBOARD_INTEGRATION_SIGNAL_PORT,
  ],
})
export class MasterDashboardReadModelModule {}