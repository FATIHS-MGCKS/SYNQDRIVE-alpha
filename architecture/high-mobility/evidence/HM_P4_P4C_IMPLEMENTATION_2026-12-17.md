# HM-P4 P4-C implementation slice

| Field | Value |
|-------|-------|
| **Phase** | HM-P4 P4-C |
| **Branch** | `cursor/hm-p4c-implementation-29cb` |
| **Prerequisite** | Reviews #2789 merged @ `3b00c0f9cdb5ea7fe8872a46ec626f629d4ebafa`; cert HEAD `f257fce149d322487277ebf148b599b174735729` |
| **Scope** | #2788 @ `a313625d8` |
| **MCE** | MOI fragments only |

## Delivered

1. **DDL** — `backend/src/modules/clickhouse/migrations/008_hm_telemetry_observations.sql` (ReplacingMergeTree, org/link/message idempotency).
2. **History service** — `high-mobility-telemetry-clickhouse-history.service.ts` + row builder logic.
3. **Ingestion handoff** — Telemetry-APP mirrors after successful PG current-state upsert (`applied: true`).
4. **Retry** — `hm_telemetry_observation` on `clickhouse-mirror-retry` processor.
5. **Registry** — `hm_telemetry_observations` entry in `clickhouse-table-registry.ts`.
6. **CI** — `test:high-mobility:p4c-clickhouse-history:integration` + `hm-p4c-clickhouse-history-ci.sh` (disposable ClickHouse via docker compose, wired in VO-5B postgres CI harness).

## Tests

| Suite | Gate |
|-------|------|
| `high-mobility-telemetry-clickhouse-history.logic.unit.spec.ts` | always (bundled) |
| `high-mobility-p4c-clickhouse-history.integration.spec.ts` | `HM_P4C_CLICKHOUSE_HISTORY=1` + `CLICKHOUSE_URL` |

## Out of scope

P4-D retention/delete, P4-E DIMO matrix, P5 consumers, backfill, deploy.