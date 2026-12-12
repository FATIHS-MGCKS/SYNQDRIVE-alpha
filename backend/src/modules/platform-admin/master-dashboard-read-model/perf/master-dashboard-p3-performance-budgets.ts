/**
 * Master Dashboard V2 P3 — operational signal contract §9 performance budgets (P3-PR5).
 * Measured targets for disposable PostgreSQL CI; distinct from P2B.3 deadline caps.
 */
export type MasterDashboardP3PerformanceBudget = {
  readonly acceptanceId: 'P3-PERF-01' | 'P3-PERF-02' | 'P3-PERF-03';
  readonly p95Ms: number;
  readonly maxSqlRoundTrips: number;
  readonly label: string;
};

export const MASTER_DASHBOARD_P3_PERF_REGRESSION_TOLERANCE_RATIO = 0.15;

/** Normative targets — [`MASTER_DASHBOARD_V2_P3_P9_OPERATIONAL_SIGNAL_CONTRACT.md` §9](../../../../../../architecture/platform-admin/plans/MASTER_DASHBOARD_V2_P3_P9_OPERATIONAL_SIGNAL_CONTRACT.md) */
export const MASTER_DASHBOARD_P3_PERFORMANCE_BUDGETS = {
  operationalDashboardCompose: {
    acceptanceId: 'P3-PERF-01',
    p95Ms: 2500,
    maxSqlRoundTrips: 40,
    label: 'GET operational dashboard compose',
  },
  platformHealthSectionReader: {
    acceptanceId: 'P3-PERF-02',
    p95Ms: 800,
    maxSqlRoundTrips: 12,
    label: 'Section reader: platform health',
  },
  billingSnapshotSectionReader: {
    acceptanceId: 'P3-PERF-03',
    p95Ms: 600,
    maxSqlRoundTrips: 8,
    label: 'Section reader: billing snapshot',
  },
} as const satisfies Record<string, MasterDashboardP3PerformanceBudget>;

export const MASTER_DASHBOARD_P3_PERF_SAMPLE_COUNT = 50;

export function computeP95Ms(samplesMs: readonly number[]): number {
  if (samplesMs.length === 0) {
    throw new Error('computeP95Ms: empty samples');
  }
  const sorted = [...samplesMs].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1);
  return sorted[Math.max(0, index)]!;
}

export function maxAllowedP95MsFromBaseline(baselineP95Ms: number): number {
  if (!Number.isFinite(baselineP95Ms) || baselineP95Ms <= 0) {
    throw new Error('maxAllowedP95MsFromBaseline: invalid baseline');
  }
  return baselineP95Ms * (1 + MASTER_DASHBOARD_P3_PERF_REGRESSION_TOLERANCE_RATIO);
}

export function assertP95WithinBudget(
  observedP95Ms: number,
  budget: Pick<MasterDashboardP3PerformanceBudget, 'acceptanceId' | 'p95Ms'>,
  baselineP95Ms: number,
): void {
  const regressionCeiling = maxAllowedP95MsFromBaseline(baselineP95Ms);
  if (observedP95Ms > budget.p95Ms) {
    throw new Error(
      `${budget.acceptanceId}: observed p95 ${observedP95Ms}ms exceeds contract budget ${budget.p95Ms}ms`,
    );
  }
  if (observedP95Ms > regressionCeiling) {
    throw new Error(
      `${budget.acceptanceId}: observed p95 ${observedP95Ms}ms exceeds regression ceiling ${regressionCeiling}ms (baseline ${baselineP95Ms}ms)`,
    );
  }
}

export function assertSqlRoundTripsWithinBudget(
  observedRoundTrips: number,
  budget: Pick<MasterDashboardP3PerformanceBudget, 'acceptanceId' | 'maxSqlRoundTrips'>,
): void {
  if (observedRoundTrips > budget.maxSqlRoundTrips) {
    throw new Error(
      `${budget.acceptanceId}: observed SQL round-trips ${observedRoundTrips} exceeds budget ${budget.maxSqlRoundTrips}`,
    );
  }
}