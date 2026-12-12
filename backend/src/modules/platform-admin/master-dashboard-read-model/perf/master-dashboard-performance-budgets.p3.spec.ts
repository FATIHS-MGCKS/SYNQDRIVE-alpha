import { MASTER_DASHBOARD_P3_PERFORMANCE_BASELINE_V1 as baseline } from './master-dashboard-p3-performance-baseline.v1';
import {
  MASTER_DASHBOARD_P3_PERF_REGRESSION_TOLERANCE_RATIO,
  MASTER_DASHBOARD_P3_PERFORMANCE_BUDGETS,
  computeP95Ms,
  maxAllowedP95MsFromBaseline,
} from './master-dashboard-p3-performance-budgets';
import {
  assertMasterDashboardP3PerfAgainstP2b3Deadlines,
  validateMasterDashboardP3PerfAgainstP2b3Deadlines,
} from './master-dashboard-p3-performance-p2b3-alignment';
import { MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT } from '../../../../synq/master-dashboard/p2b3-deadline-budget.config';

describe('P3-PR5 — performance budgets (contract §9)', () => {
  it('registry matches frozen baseline captured at P3-PR5 merge', () => {
    expect(baseline.schemaVersion).toBe('1.0.0');
    expect(baseline.regressionToleranceRatio).toBe(MASTER_DASHBOARD_P3_PERF_REGRESSION_TOLERANCE_RATIO);
    expect(MASTER_DASHBOARD_P3_PERFORMANCE_BUDGETS.operationalDashboardCompose).toMatchObject(
      baseline.budgets.operationalDashboardCompose,
    );
    expect(MASTER_DASHBOARD_P3_PERFORMANCE_BUDGETS.platformHealthSectionReader).toMatchObject(
      baseline.budgets.platformHealthSectionReader,
    );
    expect(MASTER_DASHBOARD_P3_PERFORMANCE_BUDGETS.billingSnapshotSectionReader).toMatchObject(
      baseline.budgets.billingSnapshotSectionReader,
    );
  });

  it('acceptance IDs bind to operational signal contract table', () => {
    expect(MASTER_DASHBOARD_P3_PERFORMANCE_BUDGETS.operationalDashboardCompose.acceptanceId).toBe('P3-PERF-01');
    expect(MASTER_DASHBOARD_P3_PERFORMANCE_BUDGETS.platformHealthSectionReader.acceptanceId).toBe('P3-PERF-02');
    expect(MASTER_DASHBOARD_P3_PERFORMANCE_BUDGETS.billingSnapshotSectionReader.acceptanceId).toBe('P3-PERF-03');
  });

  it('computeP95Ms uses inclusive 95th percentile indexing', () => {
    const samples = Array.from({ length: 50 }, (_, i) => i + 1);
    expect(computeP95Ms(samples)).toBe(48);
    expect(computeP95Ms([10, 20, 30])).toBe(30);
  });

  it('regression ceiling is baseline + 15%', () => {
    expect(maxAllowedP95MsFromBaseline(2500)).toBeCloseTo(2875, 5);
    expect(maxAllowedP95MsFromBaseline(800)).toBeCloseTo(920, 5);
  });

  it('P3 perf p95 targets sit below P2B.3 deadline caps', () => {
    expect(validateMasterDashboardP3PerfAgainstP2b3Deadlines(MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT)).toEqual({
      ok: true,
    });
    expect(() => assertMasterDashboardP3PerfAgainstP2b3Deadlines(MASTER_DASHBOARD_P2B3_BUDGET_DEFAULT)).not.toThrow();
  });
});