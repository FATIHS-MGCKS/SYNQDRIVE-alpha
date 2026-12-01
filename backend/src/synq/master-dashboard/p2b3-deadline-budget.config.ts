/**
 * Master Dashboard V2 P2B.3 — OD-P2B-04 / PAD-DEC-019 defaults and validation.
 * Runtime values are loaded via Nest/Vite configuration; defaults are not SLAs.
 */
export const MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT = {
  DEPENDENCY_TIMEOUT_MS: 5000,
  PLATFORM_HEALTH_TIMEOUT_MS: 8000,
  DASHBOARD_COMPOSER_TIMEOUT_MS: 12000,
  FRONTEND_REQUEST_TIMEOUT_MS: 15000,
  OPERATIONAL_REFRESH_MS: 60000,
} as const;

/** @deprecated Use DEFAULT + runtime config; kept for mirror/tests. */
export const MASTER_DASHBOARD_P2B3_BUDGET = MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT;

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

export function parsePositiveMsEnv(
  raw: string | undefined,
  fallback: number,
  fieldName: string,
): number {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return fallback;
  }
  const trimmed = String(raw).trim();
  if (!/^\d+$/.test(trimmed)) {
    throw new Error(`Invalid ${fieldName}: malformed positive integer (got "${raw}")`);
  }
  const value = parseInt(trimmed, 10);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`Invalid ${fieldName}: out-of-range (got "${raw}")`);
  }
  return value;
}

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

export function assertMasterDashboardP2b3Budgets(budgets: MasterDashboardP2b3Budget): MasterDashboardP2b3Budget {
  const validation = validateMasterDashboardP2b3Budgets(budgets);
  if (!validation.ok) {
    throw new Error(`Invalid Master Dashboard P2B.3 budgets: ${validation.reason}`);
  }
  return budgets;
}