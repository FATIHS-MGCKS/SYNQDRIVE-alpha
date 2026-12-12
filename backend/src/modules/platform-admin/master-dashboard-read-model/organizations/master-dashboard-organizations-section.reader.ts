import { Injectable } from '@nestjs/common';
import { OrganizationStatus } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { loadMasterDashboardIdentityMetrics } from '../identities/master-dashboard-identity-metrics.util';
import { loadMasterDashboardOrgsNeedingAttention } from './master-dashboard-org-attention.util';
import type {
  MasterDashboardOrgCountKpiV1,
  MasterDashboardOrganizationsSectionPayloadV1,
} from './master-dashboard-organizations-section.types';
import { MASTER_DASHBOARD_ORGANIZATIONS_SECTION_CONTRACT_VERSION } from './master-dashboard-organizations-section.types';

@Injectable()
export class MasterDashboardOrganizationsSectionReader {
  constructor(private readonly prisma: PrismaService) {}

  async readOrganizationsSection(): Promise<MasterDashboardOrganizationsSectionPayloadV1> {
    const [lifecycle, attention, identityMetrics] = await Promise.all([
      this.readLifecycle(),
      loadMasterDashboardOrgsNeedingAttention(this.prisma),
      loadMasterDashboardIdentityMetrics(this.prisma),
    ]);

    return {
      contractVersion: MASTER_DASHBOARD_ORGANIZATIONS_SECTION_CONTRACT_VERSION,
      lifecycle,
      attention,
      platformUsers: identityMetrics.uniquePlatformUsers,
      membershipsAndInvites: identityMetrics.membershipsVsInvites,
    };
  }

  private async readCount(query: () => Promise<number>): Promise<MasterDashboardOrgCountKpiV1> {
    try {
      return { value: await query(), unknownCount: false };
    } catch {
      return { value: null, unknownCount: true };
    }
  }

  private async readLifecycle(): Promise<MasterDashboardOrganizationsSectionPayloadV1['lifecycle']> {
    const [total, active, pending, suspended, archived] = await Promise.all([
      this.readCount(() => this.prisma.organization.count()),
      this.readCount(() =>
        this.prisma.organization.count({ where: { status: OrganizationStatus.ACTIVE } }),
      ),
      this.readCount(() =>
        this.prisma.organization.count({ where: { status: OrganizationStatus.PENDING } }),
      ),
      this.readCount(() =>
        this.prisma.organization.count({ where: { status: OrganizationStatus.SUSPENDED } }),
      ),
      this.readCount(() =>
        this.prisma.organization.count({ where: { status: OrganizationStatus.ARCHIVED } }),
      ),
    ]);

    return { total, active, pending, suspended, archived };
  }

}