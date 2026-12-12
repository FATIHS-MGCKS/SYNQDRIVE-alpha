import type { PrismaClient } from '@prisma/client';
import { BillingStatus } from '@prisma/client';
import type { MasterDashboardOrgAttentionItemV1 } from '../executive/master-dashboard-executive-section.types';

export async function loadMasterDashboardOrgsNeedingAttention(
  prisma: Pick<PrismaClient, 'billingSubscription' | 'billingReconciliationDrift'>,
): Promise<{
  count: number;
  items: MasterDashboardOrgAttentionItemV1[];
  queryFailed: boolean;
}> {
  try {
    const [pastDue, openDrifts] = await Promise.all([
      prisma.billingSubscription.findMany({
        where: { status: BillingStatus.PAST_DUE },
        select: { organization: { select: { id: true, companyName: true } } },
        take: 20,
      }),
      prisma.billingReconciliationDrift.findMany({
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