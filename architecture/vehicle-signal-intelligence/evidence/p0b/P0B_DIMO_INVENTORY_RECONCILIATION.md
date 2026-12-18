# P0B DIMO signal inventory reconciliation

| Field | Value |
|-------|-------|
| **Machine bundle** | [`P0B_DIMO_SIGNAL_INVENTORY.json`](P0B_DIMO_SIGNAL_INVENTORY.json) |
| **Production FSD (56)** | [`P0B_FSD_PRODUCTION_SIGNALS_56.json`](P0B_FSD_PRODUCTION_SIGNALS_56.json) |
| **VLS top-level keys (51 telematics-native + SynqDrive extensions)** | [`P0B_PRODUCTION_VLS_RAW_PAYLOAD_KEYS.txt`](P0B_PRODUCTION_VLS_RAW_PAYLOAD_KEYS.txt) |

## Layer exact counts

| Layer | Count | Authority |
|-------|------:|-----------|
| VSI canonical registry (`vsi-canonical-signal-v1`) | **21** | `canonical-signal-keys.ts` |
| DIMO GraphQL latest-snapshot query fields | **32** | `latest-vehicle-snapshot.query.ts` |
| DIMO HF poll aggregated fields | **15** | `high-frequency.query.ts` |
| FSD classifier KNOWN/LOCATION/STRING sets | **55** | `fsd-signal-shape.classifier.v1.ts` |
| Production FSD distinct `signal_name` | **56** | PostgreSQL aggregate |
| Repo union (snapshot ∪ HF ∪ classifier) | **72** | Generator |
| Repo union ∪ production FSD names | **83** | Generator |
| Production VLS `raw_payload_json` keys (6 rows) | **51** lines in txt | PostgreSQL |
| Production P3A distinct native names | **8** | PostgreSQL |
| Production `vehicle_driving_capabilities.signal_name` | **17** distinct | PostgreSQL |
| Documentation / evidence corpora (DI EXP021 replay lists, audit prose) | **~97** (non-authoritative superset) | Not merged into implementation union |

## Reconciliation axes

| Axis | Definition | P0B coverage |
|------|------------|--------------|
| **Declared** | DIMO `availableSignals` / P3A catalog axes / driving_capabilities | P3A prod **8** natives; fleet-wide union **not** run (no live discovery) |
| **Observed** | FSD evidence states + VLS payload keys | **56** FSD + **51** VLS keys |
| **Queried** | Routine snapshot **32** + HF **15** | Repo-static |
| **Mapped** | Native → `vsi-canonical-signal-v1` | `vsi-p3a-catalog-axis.contract.ts` + evaluator maps |
| **Persisted** | VLS PostgreSQL, CH mirrors, FSD tables | Schema paths documented; CH **row counts blocked** |
| **Consumed** | Services/UI | [`P0B_CONSUMER_DEPENDENCY_MATRIX.json`](P0B_CONSUMER_DEPENDENCY_MATRIX.json) |

## Production FSD — all 56 `signal_name` values

Authoritative machine list: **`P0B_FSD_PRODUCTION_SIGNALS_56.json`** (`distinct_count: 56`). Includes one synthetic meta row `__fsd3_declared_catalog_fingerprint__` (4 OBSERVED rows) plus **55** provider native names.

Regenerate human-readable enumeration:

```bash
node -e "require('./architecture/vehicle-signal-intelligence/evidence/p0b/P0B_FSD_PRODUCTION_SIGNALS_56.json').signals.forEach((s,i)=>console.log(String(i+1).padStart(2)+'. '+s.signal_name+' ['+s.evidence_states.join(',')+']'))"
```

Tab-separated rollup: [`p0b_fsd_prod_agg.tsv`](p0b_fsd_prod_agg.tsv).

## Gaps (not deferred silently)

| Gap | Blocker / deferral |
|-----|-------------------|
| Fleet-wide `availableSignals` union | **BLOCKER** without authorized live discovery |
| Production ClickHouse per-signal counts | **BLOCKER** — tooling |
| Full ~97 doc corpus machine merge | **Owner deferral** — reference only |