import {
  MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT,
  assertMasterDashboardP2b3Budgets,
  parsePositiveMsEnv,
  type MasterDashboardP2b3Budget,
} from '../../../../shared/master-dashboard/p2b3-deadline-budget.config';

let testBudgetOverride: MasterDashboardP2b3Budget | null = null;

function envString(key: string): string | undefined {
  const value = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env?.[key];
  return typeof value === 'string' ? value : undefined;
}

export function loadFrontendMasterDashboardP2b3Budget(): MasterDashboardP2b3Budget {
  if (testBudgetOverride) return testBudgetOverride;
  return assertMasterDashboardP2b3Budgets({
    DEPENDENCY_TIMEOUT_MS: MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT.DEPENDENCY_TIMEOUT_MS,
    PLATFORM_HEALTH_TIMEOUT_MS: MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT.PLATFORM_HEALTH_TIMEOUT_MS,
    DASHBOARD_COMPOSER_TIMEOUT_MS: MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT.DASHBOARD_COMPOSER_TIMEOUT_MS,
    FRONTEND_REQUEST_TIMEOUT_MS: parsePositiveMsEnv(
      envString('VITE_MASTER_DASHBOARD_P2B3_FRONTEND_REQUEST_TIMEOUT_MS'),
      MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT.FRONTEND_REQUEST_TIMEOUT_MS,
      'VITE_MASTER_DASHBOARD_P2B3_FRONTEND_REQUEST_TIMEOUT_MS',
    ),
    OPERATIONAL_REFRESH_MS: parsePositiveMsEnv(
      envString('VITE_MASTER_DASHBOARD_P2B3_OPERATIONAL_REFRESH_MS'),
      MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT.OPERATIONAL_REFRESH_MS,
      'VITE_MASTER_DASHBOARD_P2B3_OPERATIONAL_REFRESH_MS',
    ),
  });
}

export function __setFrontendMasterDashboardP2b3BudgetForTests(
  budgets: MasterDashboardP2b3Budget | null,
): void {
  testBudgetOverride = budgets;
}