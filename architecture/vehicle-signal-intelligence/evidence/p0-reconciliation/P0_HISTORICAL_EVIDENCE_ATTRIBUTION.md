# P0 reconciliation — historical signal evidence attribution (production read-only)

| Field | Value |
|-------|-------|
| **Date** | 2026-12-18 (Europe/Berlin) |
| **Method** | PostgreSQL aggregates via SSH `synqdrive-admin`; no payload export |
| **Policy** | Distinguish synthetic FSD metadata from vehicle-native signals |

## FSD evidence states (fleet aggregate)

| `evidence_state` | Row count |
|------------------|----------:|
| DEFERRED | 67 |
| DECLARED_ONLY | 67 |
| NOT_EVALUABLE | 49 |
| OBSERVED | **4** |

**Reconciled interpretation:** All **4** `OBSERVED` rows are **`__fsd3_declared_catalog_fingerprint__`** (synthetic catalog fingerprint). **Zero** native DIMO signal names carry `OBSERVED` on this production baseline.

```sql
SELECT signal_name, count(*)
FROM fsd_discovery_signal_evidence
WHERE evidence_state = 'OBSERVED'
GROUP BY 1;
-- sole row: __fsd3_declared_catalog_fingerprint__ | 4
```

P0 table “OBSERVED 4” is **arithmetically correct** but **must not** be read as four observed vehicle telemetry signals.

## Per-run / vehicle / link attribution

| `fsd_discovery_run.id` | `vehicle_id` | `provider_source_link_id` | Distinct `signal_name` |
|------------------------|--------------|---------------------------|------------------------:|
| cmw9o1rf5000an9x3h5exkupm | 68868291-5478-42cd-b0c4-cc77b2a78e21 | 805b271c-ba87-4776-9e39-23e24d595c53 | 27 |
| cmw9o1sh4005cn9x37kmfukz5 | 19fedd4b-c4e8-4de8-a125-dab293326e7e | 9ff5e350-cd4b-4e3a-956a-4f1770b017f2 | 32 |
| cmw9o1tdb009tn9x3yw4x5fxg | c10351f8-b6a2-4258-947f-631aeaa6d359 | 71b75519-3053-4836-8bcd-554680d592b2 | 31 |
| cmw9o1ubx00e7n9x34s8yo2la | 8c850ff1-4201-432b-af2e-2711dbc7ca48 | 6fcca9d4-99d5-4be8-8985-e9369c53b7f6 | 30 |

Union of production FSD native names remains **56** (see `P0B_FSD_PRODUCTION_SIGNALS_56.json`). Per-vehicle subsets differ; **no cross-fleet `availableSignals` union** was executed in reconciliation.

## ClickHouse production inventory

| Check | Result |
|-------|--------|
| `clickhouse-client` on PATH (`synqdrive-admin`) | **not found** |
| Row counts per `telemetry_*` / `hm_telemetry_observations` | **not collected** |
| Repository producer/consumer registry | `P0B_CLICKHOUSE_TABLE_REGISTRY_SNAPSHOT.json` |

**Remaining evidence:** ops-approved read-only CH count query or documented external CH endpoint (no new infrastructure).

## VLS / VSI03

- **6** `vehicle_latest_states` rows; **51** top-level `raw_payload_json` keys (`P0B_PRODUCTION_VLS_RAW_PAYLOAD_KEYS.txt`).
- **1288** `vehicle_provider_source_observations` (VSI03 P2C) — attribution to poll cycles, not re-aggregated per signal in this pass.