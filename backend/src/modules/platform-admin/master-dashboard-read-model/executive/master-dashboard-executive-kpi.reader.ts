import { Injectable } from '@nestjs/common';
import { BillingStatus, OrganizationStatus } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import type {
  MasterDashboardExecutiveSectionPayloadV1,
  MasterDashboardOrgAttentionItemV1,
} from './master-dashboard-executive-section.types';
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
    try {
      const [pastDue, openDrifts] = await Promise.all([
        this.prisma.billingSubscription.findMany({
          where: { status: BillingStatus.PAST_DUE },
          select: { organization: { select: { id: true, companyName: true } } },
          take: 20,
        }),
        this.prisma.billingReconciliationDrift.findMany({
          where: { resolvedAt: null },
          select: { organization: { select: { id: true, companyName: true } } },
          take: 20,
        }),
      ]);

      const map = new Map<string, MasterDashboardOrgAttentionItemV1>();

      const upsert = (
        org: { id: string; companyName: string },
        reason: string,
        severity: 'critical' | 'warning',
      ) => {
        const existing = map.get(org.id);
        if (existing) {
          if (!existing.reasons.includes(reason)) existing.reasons.push(reason);
          if (severity === 'critical') existing.severity = 'critical';
          return;
        }
        map.set(org.id, {
          organizationId: org.id,
          organizationName: org.companyName,
          reasons: [reason],
          severity,
        });
      };

      for (const row of pastDue) {
        if (row.organization) upsert(row.organization, 'PAST_DUE', 'warning');
      }
      for (const row of openDrifts) {
        if (row.organization) upsert(row.organization, 'RECONCILIATION_DRIFT', 'critical');
      }

      const items = Array.from(map.values());
      return { count: items.length, items, queryFailed: false };
    } catch {
      return { count: 0, items: [], queryFailed: true };
    }
  }
}