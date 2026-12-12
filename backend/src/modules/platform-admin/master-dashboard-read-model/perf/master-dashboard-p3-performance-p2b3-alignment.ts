import type { MasterDashboardP2b3Budget } from '../../../../synq/master-dashboard/p2b3-deadline-budget.config';
import { MASTER_DASHBOARD_P3_PERFORMANCE_BUDGETS } from './master-dashboard-p3-performance-budgets';

/**
 * P3 perf targets must stay strictly below P2B.3 deadline caps (deadlines are worst-case, not SLAs).
 */
export function validateMasterDashboardP3PerfAgainstP2b3Deadlines(
  budgets: MasterDashboardP2b3Budget,
): { ok: true } | { ok: false; reason: string } {
  const compose = MASTER_DASHBOARD_P3_PERFORMANCE_BUDGETS.operationalDashboardCompose;
  if (compose.p95Ms >= budgets.DASHBOARD_COMPOSER_TIMEOUT_MS) {
    return { ok: false, reason: 'p3_compose_p95_not_below_composer_deadline' };
  }
  const platformHealth = MASTER_DASHBOARD_P3_PERFORMANCE_BUDGETS.platformHealthSectionReader;
  if (platformHealth.p95Ms >= budgets.PLATFORM_HEALTH_TIMEOUT_MS) {
    return { ok: false, reason: 'p3_platform_health_p95_not_below_dependency_deadline' };
  }
  const billing = MASTER_DASHBOARD_P3_PERFORMANCE_BUDGETS.billingSnapshotSectionReader;
  if (billing.p95Ms >= budgets.DEPENDENCY_TIMEOUT_MS) {
    return { ok: false, reason: 'p3_billing_p95_not_below_dependency_deadline' };
  }
  return { ok: true };
}

export function assertMasterDashboardP3PerfAgainstP2b3Deadlines(budgets: MasterDashboardP2b3Budget): void {
  const validation = validateMasterDashboardP3PerfAgainstP2b3Deadlines(budgets);
  if (!validation.ok) {
    throw new Error(`Invalid Master Dashboard P3 perf vs P2B.3 deadlines: ${validation.reason}`);
  }
}