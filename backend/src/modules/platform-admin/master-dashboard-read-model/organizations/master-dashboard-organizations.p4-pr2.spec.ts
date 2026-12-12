import { OrganizationInviteStatus, OrganizationStatus } from '@prisma/client';
import { MasterDashboardOrganizationsSectionReader } from './master-dashboard-organizations-section.reader';

describe('master-dashboard-organizations (P4-ORG-01 / P4-ORG-02 / P4-KPI-03 / P4-KPI-04)', () => {
  function readerWithPrisma(prisma: Record<string, unknown>) {
    return new MasterDashboardOrganizationsSectionReader(prisma as any);
  }

  it('P4-ORG-01: exposes lifecycle counts by status', async () => {
    const organization = { count: jest.fn() };
    organization.count
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(6)
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(1);
    const prisma = {
      organization,
      user: { count: jest.fn().mockResolvedValue(0) },
      organizationMembership: { count: jest.fn().mockResolvedValue(0) },
      organizationUserInvite: { count: jest.fn().mockResolvedValue(0) },
      billingSubscription: { findMany: jest.fn().mockResolvedValue([]) },
      billingReconciliationDrift: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const section = await readerWithPrisma(prisma).readOrganizationsSection();

    expect(organization.count).toHaveBeenCalledWith({
      where: { status: OrganizationStatus.ACTIVE },
    });
    expect(section.lifecycle.total.value).toBe(10);
    expect(section.lifecycle.active.value).toBe(6);
    expect(section.lifecycle.pending.value).toBe(2);
  });

  it('P4-KPI-03: platform user count', async () => {
    const prisma = {
      organization: { count: jest.fn().mockResolvedValue(0) },
      user: { count: jest.fn().mockResolvedValue(99) },
      organizationMembership: { count: jest.fn().mockResolvedValue(0) },
      organizationUserInvite: { count: jest.fn().mockResolvedValue(0) },
      billingSubscription: { findMany: jest.fn().mockResolvedValue([]) },
      billingReconciliationDrift: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const section = await readerWithPrisma(prisma).readOrganizationsSection();
    expect(section.platformUsers).toEqual({ value: 99, unknownCount: false });
  });

  it('P4-KPI-04: memberships vs pending invites', async () => {
    const prisma = {
      organization: { count: jest.fn().mockResolvedValue(0) },
      user: { count: jest.fn().mockResolvedValue(0) },
      organizationMembership: { count: jest.fn().mockResolvedValue(40) },
      organizationUserInvite: {
        count: jest.fn().mockResolvedValue(3),
      },
      billingSubscription: { findMany: jest.fn().mockResolvedValue([]) },
      billingReconciliationDrift: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const section = await readerWithPrisma(prisma).readOrganizationsSection();
    expect(prisma.organizationUserInvite.count).toHaveBeenCalledWith({
      where: { status: OrganizationInviteStatus.PENDING },
    });
    expect(section.membershipsAndInvites.memberships.value).toBe(40);
    expect(section.membershipsAndInvites.pendingInvites.value).toBe(3);
    expect(section.membershipsAndInvites.notApplicable).toBe(false);
  });
});