/**
 * Master Dashboard V2 P2B.3 — OD-P2B-04 / PAD-DEC-019 initial configurable budgets.
 * Not measured production SLAs.
 */
export const MASTER_DASHBOARD_P2B3_BUDGET = {
  DEPENDENCY_TIMEOUT_MS: 5000,
  PLATFORM_HEALTH_TIMEOUT_MS: 8000,
  DASHBOARD_COMPOSER_TIMEOUT_MS: 12000,
  FRONTEND_REQUEST_TIMEOUT_MS: 15000,
  OPERATIONAL_REFRESH_MS: 60000,
} as const;

export type MasterDashboardP2b3Budget = {
  readonly DEPENDENCY_TIMEOUT_MS: number;
  readonly PLATFORM_HEALTH_TIMEOUT_MS: number;
  readonly DASHBOARD_COMPOSER_TIMEOUT_MS: number;
  readonly FRONTEND_REQUEST_TIMEOUT_MS: number;
  readonly OPERATIONAL_REFRESH_MS: number;
};

export type MasterDashboardP2b3BudgetValidation =
  | { ok: true }
  | { ok: false; reason: string };

export function validateMasterDashboardP2b3Budgets(
  budgets: MasterDashboardP2b3Budget,
): MasterDashboardP2b3BudgetValidation {
  const entries = Object.entries(budgets) as Array<[keyof MasterDashboardP2b3Budget, number]>;
  for (const [key, value] of entries) {
    if (!Number.isFinite(value) || value <= 0) {
      return { ok: false, reason: `${String(key)}_non_positive` };
    }
  }
  if (budgets.DEPENDENCY_TIMEOUT_MS > budgets.DASHBOARD_COMPOSER_TIMEOUT_MS) {
    return { ok: false, reason: 'dependency_exceeds_composer' };
  }
  if (budgets.PLATFORM_HEALTH_TIMEOUT_MS > budgets.DASHBOARD_COMPOSER_TIMEOUT_MS) {
    return { ok: false, reason: 'platform_health_exceeds_composer' };
  }
  if (budgets.DASHBOARD_COMPOSER_TIMEOUT_MS > budgets.FRONTEND_REQUEST_TIMEOUT_MS) {
    return { ok: false, reason: 'composer_exceeds_frontend' };
  }
  return { ok: true };
}