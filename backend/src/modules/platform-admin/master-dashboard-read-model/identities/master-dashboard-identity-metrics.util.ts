import type { PrismaClient } from '@prisma/client';
import { OrganizationInviteStatus } from '@prisma/client';
import type { MasterDashboardOrgCountKpiV1 } from '../organizations/master-dashboard-organizations-section.types';

export interface MasterDashboardMembershipsVsInvitesV1 {
  memberships: MasterDashboardOrgCountKpiV1;
  pendingInvites: MasterDashboardOrgCountKpiV1;
  notApplicable: boolean;
}

export interface MasterDashboardIdentityMetricsV1 {
  uniquePlatformUsers: MasterDashboardOrgCountKpiV1;
  membershipsVsInvites: MasterDashboardMembershipsVsInvitesV1;
}

async function readCount(query: () => Promise<number>): Promise<MasterDashboardOrgCountKpiV1> {
  try {
    return { value: await query(), unknownCount: false };
  } catch {
    return { value: null, unknownCount: true };
  }
}

/** P4-ID-01 / P4-ID-02 — shared IAM read aggregates (organizations + identities sections). */
export async function loadMasterDashboardIdentityMetrics(
  prisma: Pick<PrismaClient, 'user' | 'organizationMembership' | 'organizationUserInvite'>,
): Promise<MasterDashboardIdentityMetricsV1> {
  const [uniquePlatformUsers, membershipsVsInvites] = await Promise.all([
    readCount(() => prisma.user.count()),
    readMembershipsAndInvites(prisma),
  ]);
  return { uniquePlatformUsers, membershipsVsInvites };
}

async function readMembershipsAndInvites(
  prisma: Pick<PrismaClient, 'organizationMembership' | 'organizationUserInvite'>,
): Promise<MasterDashboardMembershipsVsInvitesV1> {
  try {
    const [memberships, pendingInvites] = await Promise.all([
      prisma.organizationMembership.count(),
      prisma.organizationUserInvite.count({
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