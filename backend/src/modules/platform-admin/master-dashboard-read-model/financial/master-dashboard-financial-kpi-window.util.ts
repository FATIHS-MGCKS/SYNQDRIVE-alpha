import type { BillingDashboardKpiWindow } from '../ports/billing-dashboard-kpi.types';

/** UTC calendar month window for P5-KPI-01/02 (MRR + invoiced recurring). */
export function resolveMasterDashboardFinancialKpiWindowUtcMonth(
  evaluationNow: Date,
): BillingDashboardKpiWindow {
  const y = evaluationNow.getUTCFullYear();
  const m = evaluationNow.getUTCMonth();
  return {
    start: new Date(Date.UTC(y, m, 1, 0, 0, 0, 0)),
    end: new Date(Date.UTC(y, m + 1, 1, 0, 0, 0, 0)),
  };
}