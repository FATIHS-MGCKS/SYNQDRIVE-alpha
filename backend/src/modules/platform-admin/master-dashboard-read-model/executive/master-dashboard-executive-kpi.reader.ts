import { Injectable } from '@nestjs/common';
import { OrganizationStatus } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { loadMasterDashboardOrgsNeedingAttention } from '../organizations/master-dashboard-org-attention.util';
import type { MasterDashboardExecutiveSectionPayloadV1 } from './master-dashboard-executive-section.types';
import { MASTER_DASHBOARD_EXECUTIVE_SECTION_CONTRACT_VERSION } from './master-dashboard-executive-section.types';

@Injectable()
export class MasterDashboardExecutiveKpiReader {
  constructor(private readonly prisma: PrismaService) {}

  async readExecutiveSection(): Promise<MasterDashboardExecutiveSectionPayloadV1> {
    const activeOrganizations = await this.readActiveOrganizationsKpi();
    const orgsNeedingAttention = await this.readOrgsNeedingAttentionKpi();

    return {
      contractVersion: MASTER_DASHBOARD_EXECUTIVE_SECTION_CONTRACT_VERSION,
      kpis: {
        activeOrganizations,
        orgsNeedingAttention,
      },
    };
  }

  private async readActiveOrganizationsKpi(): Promise<
    MasterDashboardExecutiveSectionPayloadV1['kpis']['activeOrganizations']
  > {
    try {
      const value = await this.prisma.organization.count({
        where: { status: OrganizationStatus.ACTIVE },
      });
      return { value, unknownCount: false };
    } catch {
      return { value: null, unknownCount: true };
    }
  }

  private async readOrgsNeedingAttentionKpi(): Promise<
    MasterDashboardExecutiveSectionPayloadV1['kpis']['orgsNeedingAttention']
  > {
    return loadMasterDashboardOrgsNeedingAttention(this.prisma);
  }
}