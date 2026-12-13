import {
  assertP95WithinBudget,
  computeP95Ms,
  MASTER_DASHBOARD_P3_PERF_REGRESSION_TOLERANCE_RATIO,
  MASTER_DASHBOARD_P3_PERF_SAMPLE_COUNT,
} from './master-dashboard-p3-performance-budgets';

export type MasterDashboardP4PerformanceBudget = {
  readonly acceptanceId: 'P4-PERF-01';
  readonly p95Ms: number;
  readonly maxSqlRoundTrips: number;
  readonly label: string;
};

/** Normative — operational signal contract §9 (organizations attention parity for fleet). */
export const MASTER_DASHBOARD_P4_PERFORMANCE_BUDGETS = {
  fleetSectionReader: {
    acceptanceId: 'P4-PERF-01',
    p95Ms: 600,
    maxSqlRoundTrips: 10,
    label: 'Section reader: fleet + telemetry readiness',
  },
} as const satisfies Record<string, MasterDashboardP4PerformanceBudget>;

export { MASTER_DASHBOARD_P3_PERF_SAMPLE_COUNT as MASTER_DASHBOARD_P4_PERF_SAMPLE_COUNT };
export { computeP95Ms, assertP95WithinBudget };

export const MASTER_DASHBOARD_P4_PERFORMANCE_BASELINE_V1 = {
  schemaVersion: '1.0.0',
  capturedAtPr: 'P4-PR4',
  regressionToleranceRatio: MASTER_DASHBOARD_P3_PERF_REGRESSION_TOLERANCE_RATIO,
  budgets: {
    fleetSectionReader: { p95Ms: 600, maxSqlRoundTrips: 10 },
  },
} as const;