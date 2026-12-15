# POPS-P2 — Performance and resource budget plan

**Subphase:** POPS-P10.4 (enforcement), design references in POPS-P6/P7.

## API budgets (p95, non-prod certified → prod)

| Endpoint family | p95 target | Max payload | Notes |
|-----------------|-----------|-------------|-------|
| Incident list | 400 ms | 500 rows/page | Cursor pagination mandatory |
| Incident detail + diagnostics | 800 ms | 2 MB JSON | Provider timeouts 3s aggregate |
| Health snapshot | 250 ms | 64 KB | Cache 30s TTL |
| Metrics gateway | 500 ms | N/A | Delegates to Prometheus |

## Frontend

| Surface | Budget | Mitigation |
|---------|--------|------------|
| Incidents tab initial | LCP < 2.5s desktop | Virtualized table |
| Auto refresh | **Single** 60s poll owner (F20) | Remove duplicate controls POPS-P10.4 |
| Drawer open | < 100ms perceived | Prefetch on hover optional |

## Workers / ingestion

| Adapter | Max lag | Backpressure |
|---------|---------|--------------|
| Billing | 2 min | Drop duplicates via idempotency store POPS-P4.2 |
| Monitoring | 1 min | Coalesce fingerprints POPS-P4.5 |

## Verification

- Load test harness in POPS-P13.1 (k6 or existing Jest load fixtures).
- Regression: P0B-AF13 visibility poll test — no tight loop.

## Dependencies

POPS-P5 ingestion adapters, POPS-P6 read APIs, Redis cache if already used by platform-admin module (reuse, no new infra per Owner mandate).