import { OrganizationInviteStatus } from '@prisma/client';
import { MasterDashboardIdentitiesSectionReader } from './master-dashboard-identities-section.reader';

describe('master-dashboard-identities (P4-ID-01 / P4-ID-02)', () => {
  function readerWithPrisma(prisma: Record<string, unknown>) {
    return new MasterDashboardIdentitiesSectionReader(prisma as any);
  }

  it('P4-ID-01: unique platform users with fail-closed unknownCount', async () => {
    const prisma = {
      user: { count: jest.fn().mockResolvedValue(42) },
      organizationMembership: { count: jest.fn().mockResolvedValue(0) },
      organizationUserInvite: { count: jest.fn().mockResolvedValue(0) },
    };
    const section = await readerWithPrisma(prisma).readIdentitiesSection();
    expect(section.uniquePlatformUsers).toEqual({ value: 42, unknownCount: false });
  });

  it('P4-ID-02: memberships vs pending invites', async () => {
    const prisma = {
      user: { count: jest.fn().mockResolvedValue(0) },
      organizationMembership: { count: jest.fn().mockResolvedValue(12) },
      organizationUserInvite: {
        count: jest.fn().mockResolvedValue(4),
      },
    };
    const section = await readerWithPrisma(prisma).readIdentitiesSection();
    expect(prisma.organizationUserInvite.count).toHaveBeenCalledWith({
      where: { status: OrganizationInviteStatus.PENDING },
    });
    expect(section.membershipsVsInvites.memberships.value).toBe(12);
    expect(section.membershipsVsInvites.pendingInvites.value).toBe(4);
    expect(section.membershipsVsInvites.notApplicable).toBe(false);
  });
});