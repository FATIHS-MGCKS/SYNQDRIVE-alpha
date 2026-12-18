# P0B Production read-only SQL manifest

| Field | Value |
|-------|-------|
| **Audit date** | 2026-12-18 (Europe/Berlin) |
| **Transport** | SSH `synqdrive-admin@srv1374778.hstgr.cloud` |
| **Database** | `synqdrive` (PostgreSQL, `sudo -u postgres psql`) |
| **Policy** | SELECT-only aggregates; no JSONB payload export; no customer identifiers |
| **Release symlink** | `/opt/synqdrive/releases/20261207204716_v4994` |

## Sanitized queries (reproducible)

### Fleet aggregates

```sql
SELECT count(*) FROM vehicle_signal_capability_profiles;
SELECT count(*) FROM vsi_provider_catalog_axes;
SELECT count(DISTINCT provider_native_signal_name) FROM vsi_provider_catalog_axes;
SELECT count(*) FROM fsd_discovery_runs;
SELECT count(*) FROM fsd_discovery_signal_evidence;
SELECT count(DISTINCT signal_name) FROM fsd_discovery_signal_evidence;
SELECT count(*) FROM vehicle_latest_states;
SELECT count(*) FROM vehicle_provider_source_observations;
SELECT count(*) FROM vehicle_data_source_links WHERE provider='DIMO' AND is_active=true;
SELECT count(*) FROM vehicle_data_source_links WHERE provider='HIGH_MOBILITY' AND is_active=true;
SELECT count(*) FROM hm_compatibility_records;
SELECT count(*) FROM hm_compatibility_signals;
```

### FSD per-signal evidence rollup

```sql
SELECT signal_name,
       string_agg(DISTINCT evidence_state::text, ',' ORDER BY evidence_state::text),
       sum(cnt)
FROM (
  SELECT signal_name, evidence_state, count(*)::bigint cnt
  FROM fsd_discovery_signal_evidence
  GROUP BY 1, 2
) s
GROUP BY 1
ORDER BY 1;
```

Artifact: `P0B_FSD_PRODUCTION_SIGNALS_56.json` (machine-readable).

### P3A catalog axes (production)

```sql
SELECT DISTINCT provider_native_signal_name, canonical_signal_key
FROM vsi_provider_catalog_axes
ORDER BY 1;
```

### Declared capability preflight names (production)

```sql
SELECT DISTINCT signal_name
FROM vehicle_driving_capabilities
WHERE signal_name IS NOT NULL
ORDER BY 1;
```

### VLS native key union (top-level `raw_payload_json` keys only)

```sql
SELECT DISTINCT jsonb_object_keys(raw_payload_json) AS k
FROM vehicle_latest_states
ORDER BY 1;
```

Artifact: `P0B_PRODUCTION_VLS_RAW_PAYLOAD_KEYS.txt` (**51** distinct keys, 6 VLS rows).

## Limitations

| Limitation | Classification |
|------------|----------------|
| No `organization_id` breakdown in P0B aggregates | Acceptable for P0B privacy; P1 row-level reads must be org-scoped |
| ClickHouse: `clickhouse-client` **not** on PATH for `synqdrive-admin` | **BLOCKER** for production CH row counts |
| No production env flag dump | Intentional read-only boundary |
| HM active links = 0 | HM runtime signals not observable on this deploy |

## Cross-reference

Template discipline: `architecture/vehicle-signal-intelligence/evidence/VSI_P5B1_PRODUCTION_READONLY_AUDIT_TEMPLATE.md` (P0B uses aggregate-only subset).