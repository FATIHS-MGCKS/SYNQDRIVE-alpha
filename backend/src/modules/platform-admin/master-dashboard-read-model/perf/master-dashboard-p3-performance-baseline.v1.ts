/** Frozen at P3-PR5 merge — regression compares observed p95 to these values + 15%. */
export const MASTER_DASHBOARD_P3_PERFORMANCE_BASELINE_V1 = {
  schemaVersion: '1.0.0',
  capturedAtPr: 'P3-PR5',
  normative:
    'architecture/platform-admin/plans/MASTER_DASHBOARD_V2_P3_P9_OPERATIONAL_SIGNAL_CONTRACT.md §9',
  regressionToleranceRatio: 0.15,
  budgets: {
    operationalDashboardCompose: { p95Ms: 2500, maxSqlRoundTrips: 40 },
    platformHealthSectionReader: { p95Ms: 800, maxSqlRoundTrips: 12 },
    billingSnapshotSectionReader: { p95Ms: 600, maxSqlRoundTrips: 8 },
  },
} as const;