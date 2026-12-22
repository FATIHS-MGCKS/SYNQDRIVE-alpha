# STI-P2-PR-020 — Provider observability scaffold (STI-F027)

**Date:** 2026-12-21  
**Phase:** PH-6-OPS  
**Predicates:** STI-P2-PR-001 merged; `blockedBySf1`: false

## Scope (scaffold only)

**F027** measurable acceptance (batch histogram + p95 target) closes with **STI-P2-PR-018** (this PR landed the metric scaffold).

| Area | Change |
|------|--------|
| `domain/billing-reconciliation.ts` | `BILLING_RECONCILIATION_BATCH_P95_TARGET_MS` + rate-limit floor estimator |
| `observability/billing-stripe-metrics.service.ts` | Prometheus counters/histograms/gauges on shared `TripMetricsService` registry |
| `observability/billing-stripe-metrics-refresh.service.ts` | Periodic gauge refresh (outbox DLQ, webhook backlog, open drifts) |
| `stripe-webhook.service.ts` | Webhook lag + processing duration + ingest outcome metrics |
| `billing-reconciliation.service.ts` | Batch + per-subscription scan histogram hooks |
| `billing-stripe-sync.listener.service.ts` | Outbound sync prevented counter |

## Metric safety (tenant isolation / cardinality / injection)

- No `organizationId`, Stripe customer/subscription ids, or PCI fields as Prometheus labels.
- Label tokens sanitized via `normalizeMetricToken` (alphanumeric + `_` / `:`, max 64 chars) on webhook `event_type` / `outcome`, drift `drift_type`, and sync `reason`.
- Gauge refresh uses aggregate `count` queries only (enum `status` / `severity` labels).
- Webhook `event_type` cardinality bounded to Stripe billing event type strings, not arbitrary user input.

## Acceptance

- **ACC-F027-PERF-P95** — scaffold tests only (`billing-reconciliation-observability.spec.ts`, metrics registry spec); performance acceptance completes with PR-018.

## Rollback

Revert observability providers and metric hooks; runtime billing behavior unchanged aside from metric recording.