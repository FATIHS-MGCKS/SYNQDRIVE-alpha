import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { QueueMonitoringService } from '@modules/observability/queue-monitoring.service';
import { PrismaService } from '@shared/database/prisma.service';
import { BILLING_DASHBOARD_KPI_PORT } from '../ports/billing-dashboard-kpi.port';
import type { BillingDashboardKpiPort } from '../ports/billing-dashboard-kpi.port';
import type { BillingOverviewProjectionSource } from '../../../../synq/platform-operational-status/dashboard-projection.types';
import { platformHealthSnapshotForIncidentComposition } from '../../../../synq/master-dashboard/p2b4-consumer-safe-error';
import { buildDashboardIncidents } from '../../../../synq/platform-operational-status/platform-operational-dashboard-projection';
import type { PlatformHealthProjectionSource } from '../../../../synq/platform-operational-status/dashboard-projection.types';
import { loadMasterDashboardOrgsNeedingAttention } from '../organizations/master-dashboard-org-attention.util';
import { aggregateMasterDashboardActionCenter } from './master-dashboard-action-center-aggregation.util';
import type { MasterDashboardActionCenterSectionPayloadV1 } from './master-dashboard-action-center-section.types';
import { buildPlatformHealthProjectionForIncidents } from './master-dashboard-platform-health-for-incidents.util';
import { readMasterDashboardResilienceStatus } from './master-dashboard-resilience-status.util';

@Injectable()
export class MasterDashboardActionCenterSectionReader {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queueMonitoring: QueueMonitoringService,
    private readonly config: ConfigService,
    @Inject(BILLING_DASHBOARD_KPI_PORT) private readonly billingKpiPort: BillingDashboardKpiPort,
  ) {}

  async readActionCenterSection(
    options: { evaluationNow?: Date } = {},
  ): Promise<MasterDashboardActionCenterSectionPayloadV1> {
    const now = options.evaluationNow ?? new Date();
    const evaluatedAt = now.toISOString();

    const [queueSnapshot, orgAttention] = await Promise.all([
      this.queueMonitoring.getMonitoringSnapshot(),
      loadMasterDashboardOrgsNeedingAttention(this.prisma),
    ]);

    const platformHealthRaw = buildPlatformHealthProjectionForIncidents({ queueSnapshot });
    const platformHealth = platformHealthSnapshotForIncidentComposition(
      platformHealthRaw as Record<string, unknown>,
    ) as PlatformHealthProjectionSource | null;

    const resilience = readMasterDashboardResilienceStatus(this.config, now);

    const billing = await this.loadBillingIncidentProjection();

    const incidents = buildDashboardIncidents({
      platformHealth,
      billing,
      resilience,
      supportCriticalOpen: 0,
      evaluatedAt,
    });

    return aggregateMasterDashboardActionCenter({
      incidents,
      orgAttentionItems: orgAttention.items,
      orgQueryFailed: orgAttention.queryFailed,
      evaluatedAt,
      asOf: evaluatedAt,
    });
  }

  private async loadBillingIncidentProjection(): Promise<BillingOverviewProjectionSource | null> {
    const result = await this.billingKpiPort.getBillingIncidentProjection();
    if (!result.ok) {
      return null;
    }
    return result.value;
  }
}