import {
  loadMasterDashboardP2b3ConfigFromEnv,
  MASTER_DASHBOARD_P2B3_DASHBOARD_COMPOSER_TIMEOUT_MS_ENV,
  MASTER_DASHBOARD_P2B3_DEPENDENCY_TIMEOUT_MS_ENV,
} from './master-dashboard-p2b3.config';
import { MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT } from '../synq/master-dashboard/p2b3-deadline-budget.config';

describe('masterDashboardP2b3 runtime config (FIX01; TIME22 env surface)', () => {
  it('TIME22 loads owner-approved defaults into Nest configuration when env is unset', () => {
    const cfg = loadMasterDashboardP2b3ConfigFromEnv({});
    expect(cfg.budgets).toMatchObject(MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT);
    expect(cfg.maxInFlightPerDependency).toBe(1);
  });

  it('rejects malformed env values', () => {
    expect(() =>
      loadMasterDashboardP2b3ConfigFromEnv({
        [MASTER_DASHBOARD_P2B3_DEPENDENCY_TIMEOUT_MS_ENV]: 'not-a-number',
      }),
    ).toThrow(/Invalid MASTER_DASHBOARD_P2B3_DEPENDENCY_TIMEOUT_MS/);
  });

  it('rejects contradictory ordering', () => {
    expect(() =>
      loadMasterDashboardP2b3ConfigFromEnv({
        [MASTER_DASHBOARD_P2B3_DASHBOARD_COMPOSER_TIMEOUT_MS_ENV]: '1000',
        [MASTER_DASHBOARD_P2B3_DEPENDENCY_TIMEOUT_MS_ENV]: '2000',
      }),
    ).toThrow(/Invalid Master Dashboard P2B.3 budgets/);
  });
});