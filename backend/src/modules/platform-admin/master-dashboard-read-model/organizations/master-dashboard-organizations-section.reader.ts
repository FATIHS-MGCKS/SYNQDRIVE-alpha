import { Injectable } from '@nestjs/common';
import { OrganizationInviteStatus, OrganizationStatus } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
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
    const [lifecycle, attention, platformUsers, membershipsAndInvites] = await Promise.all([
      this.readLifecycle(),
      loadMasterDashboardOrgsNeedingAttention(this.prisma),
      this.readCount(() => this.prisma.user.count()),
      this.readMembershipsAndInvites(),
    ]);

    return {
      contractVersion: MASTER_DASHBOARD_ORGANIZATIONS_SECTION_CONTRACT_VERSION,
      lifecycle,
      attention,
      platformUsers,
      membershipsAndInvites,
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

  private async readMembershipsAndInvites(): Promise<
    MasterDashboardOrganizationsSectionPayloadV1['membershipsAndInvites']
  > {
    try {
      const [memberships, pendingInvites] = await Promise.all([
        this.prisma.organizationMembership.count(),
        this.prisma.organizationUserInvite.count({
          where: { status: OrganizationInviteStatus.PENDING },
        }),
      ]);
      return {
        memberships: { value: memberships, unknownCount: false },
        pendingInvites: { value: pendingInvites, unknownCount: false },
        notApplicable: false,
      };
    } catch {
      return {
        memberships: { value: null, unknownCount: true },
        pendingInvites: { value: null, unknownCount: true },
        notApplicable: false,
      };
    }
  }
}