import { OrganizationStatus } from '@prisma/client';
import { MasterDashboardExecutiveKpiReader } from './master-dashboard-executive-kpi.reader';

describe('master-dashboard-executive-kpi (P4-KPI-01 / P4-KPI-02)', () => {
  function readerWithPrisma(prisma: {
    organization: { count: jest.Mock };
    billingSubscription: { findMany: jest.Mock };
    billingReconciliationDrift: { findMany: jest.Mock };
  }) {
    return new MasterDashboardExecutiveKpiReader(prisma as any);
  }

  it('P4-KPI-01: reports active organization count', async () => {
    const prisma = {
      organization: {
        count: jest.fn().mockResolvedValue(42),
      },
      billingSubscription: { findMany: jest.fn().mockResolvedValue([]) },
      billingReconciliationDrift: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const reader = readerWithPrisma(prisma);
    const section = await reader.readExecutiveSection();

    expect(prisma.organization.count).toHaveBeenCalledWith({
      where: { status: OrganizationStatus.ACTIVE },
    });
    expect(section.kpis.activeOrganizations).toEqual({
      value: 42,
      unknownCount: false,
    });
  });

  it('P4-KPI-01: unknownCount when active org query fails', async () => {
    const prisma = {
      organization: { count: jest.fn().mockRejectedValue(new Error('db')) },
      billingSubscription: { findMany: jest.fn().mockResolvedValue([]) },
      billingReconciliationDrift: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const reader = readerWithPrisma(prisma);
    const section = await reader.readExecutiveSection();

    expect(section.kpis.activeOrganizations).toEqual({
      value: null,
      unknownCount: true,
    });
  });

  it('P4-KPI-02: aggregates orgs needing attention', async () => {
    const prisma = {
      organization: { count: jest.fn().mockResolvedValue(1) },
      billingSubscription: {
        findMany: jest.fn().mockResolvedValue([
          {
            organization: { id: 'org-1', companyName: 'Acme' },
          },
        ]),
      },
      billingReconciliationDrift: {
        findMany: jest.fn().mockResolvedValue([
          {
            organization: { id: 'org-2', companyName: 'Beta' },
          },
        ]),
      },
    };
    const reader = readerWithPrisma(prisma);
    const section = await reader.readExecutiveSection();

    expect(section.kpis.orgsNeedingAttention.queryFailed).toBe(false);
    expect(section.kpis.orgsNeedingAttention.count).toBe(2);
    expect(section.kpis.orgsNeedingAttention.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ organizationId: 'org-1', reasons: ['PAST_DUE'] }),
        expect.objectContaining({
          organizationId: 'org-2',
          reasons: ['RECONCILIATION_DRIFT'],
          severity: 'critical',
        }),
      ]),
    );
  });
});