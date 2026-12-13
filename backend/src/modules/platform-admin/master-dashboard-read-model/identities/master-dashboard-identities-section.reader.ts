import { Injectable } from '@nestjs/common';
import { PrismaService } from '@shared/database/prisma.service';
import { loadMasterDashboardIdentityMetrics } from './master-dashboard-identity-metrics.util';
import {
  MASTER_DASHBOARD_IDENTITIES_SECTION_CONTRACT_VERSION,
  type MasterDashboardIdentitiesSectionPayloadV1,
} from './master-dashboard-identities-section.types';

@Injectable()
export class MasterDashboardIdentitiesSectionReader {
  constructor(private readonly prisma: PrismaService) {}

  async readIdentitiesSection(): Promise<MasterDashboardIdentitiesSectionPayloadV1> {
    const metrics = await loadMasterDashboardIdentityMetrics(this.prisma);
    return {
      contractVersion: MASTER_DASHBOARD_IDENTITIES_SECTION_CONTRACT_VERSION,
      uniquePlatformUsers: metrics.uniquePlatformUsers,
      membershipsVsInvites: metrics.membershipsVsInvites,
    };
  }
}