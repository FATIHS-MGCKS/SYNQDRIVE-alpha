/** P7-AGG-01 / P7-MISS-01 — derived aggregates from authoritative facts (no fabrication). */

export const MASTER_DASHBOARD_HISTORICAL_AGGREGATE_CONTRACT_VERSION = '1.0.0' as const;

export type MasterDashboardHistoricalAggregateAvailability =
  | 'COMPLETE'
  | 'INSUFFICIENT_DATA';

export type MasterDashboardHistoricalAggregateMetricRollup = {
  sum: number;
  count: number;
};

export type MasterDashboardHistoricalAggregateValueV1 = {
  contractVersion: typeof MASTER_DASHBOARD_HISTORICAL_AGGREGATE_CONTRACT_VERSION;
  availability: MasterDashboardHistoricalAggregateAvailability;
  factCount: number;
  /** Numeric fields summed from fact `value` objects; omitted when no numeric facts. */
  metrics?: Record<string, MasterDashboardHistoricalAggregateMetricRollup>;
};

export type HistoricalFactValueInput = {
  valueJson: unknown;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

/** Pure reducer — replay-safe for idempotent upsert (P7-AGG-01). */
export function reduceHistoricalFactsToAggregateV1(
  facts: HistoricalFactValueInput[],
): MasterDashboardHistoricalAggregateValueV1 {
  if (facts.length === 0) {
    return {
      contractVersion: MASTER_DASHBOARD_HISTORICAL_AGGREGATE_CONTRACT_VERSION,
      availability: 'INSUFFICIENT_DATA',
      factCount: 0,
    };
  }

  const metrics: Record<string, MasterDashboardHistoricalAggregateMetricRollup> = {};

  for (const fact of facts) {
    const value = asRecord(fact.valueJson);
    if (!value) continue;
    for (const [key, raw] of Object.entries(value)) {
      if (typeof raw !== 'number' || !Number.isFinite(raw)) continue;
      const cur = metrics[key] ?? { sum: 0, count: 0 };
      cur.sum += raw;
      cur.count += 1;
      metrics[key] = cur;
    }
  }

  return {
    contractVersion: MASTER_DASHBOARD_HISTORICAL_AGGREGATE_CONTRACT_VERSION,
    availability: 'COMPLETE',
    factCount: facts.length,
    metrics: Object.keys(metrics).length > 0 ? metrics : undefined,
  };
}