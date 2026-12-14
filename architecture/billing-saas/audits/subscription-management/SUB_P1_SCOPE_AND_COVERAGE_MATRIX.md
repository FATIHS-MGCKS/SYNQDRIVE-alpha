# SUB P1 — Scope and coverage matrix

## Predecessor inventory (machine-readable primary)

Source: `../commercial-billing-e2e/CBE_P0_SYSTEM_INVENTORY.json` — **not modified**.

| Metric | Expected (CBE P0) | Verified |
|--------|-------------------|----------|
| Total items | 112 | **112** |
| Allocated items | 112 | **112** |
| Unresolved allocations | 0 | **0** |
| SUB scope rows | 45 | **45** |
| SHARED_INTERFACE rows | 10 | **10** |
| Historical findings (global) | 14 | **14** (HF-001–HF-014) |
| Owner observations (global) | 11 | **11** (OBS-001–OBS-011) |

## SUB predecessor disposition

| Field | Value |
|-------|-------|
| `PREDECESSOR_SUB_ITEMS_TOTAL` | 45 |
| `PREDECESSOR_SUB_ITEMS_AUDITED` | 45 |
| `NEWLY_DISCOVERED_ITEMS` | 3 (extension register) |
| `TOTAL_SUB_INVENTORY_COVERAGE` | 48 audited surfaces (45 predecessor + 3 extension) |

Per-item disposition: `SUB_P1_INVENTORY_DISPOSITION.json`.

## Shared interfaces applicable to SUB

| Field | Value |
|-------|-------|
| `SHARED_INTERFACE_ITEMS_APPLICABLE` | 10 (G-01–G-06) |
| `SHARED_INTERFACE_ITEMS_AUDITED` | 10 |

Detail: `SUB_P1_SHARED_INTERFACE_DISPOSITION.json`, `SUB_P1_STI_CROSS_WORKSTREAM_HANDOFF.md`.

## Owner observations applicable to SUB

All 11 observations registered; SUB leads on all except pure Stripe wire items (shared with STI on OBS-007, OBS-009, OBS-010, OBS-011).

| Field | Value |
|-------|-------|
| `OWNER_OBSERVATIONS_APPLICABLE` | 11 |
| `OWNER_OBSERVATIONS_REVALIDATED` | 11 |

Detail: `SUB_P1_OWNER_OBSERVATION_REVALIDATION.md`.

## Historical findings applicable to SUB

| Field | Value |
|-------|-------|
| `HISTORICAL_FINDINGS_APPLICABLE` | 10 (HF-004–007, HF-008–009 boundary, HF-011–014) |
| `HISTORICAL_FINDINGS_REVALIDATED` | 10 |
| `HISTORICAL_FINDINGS_TRACEABILITY` | PASS (per-HF table) |

Detail: `SUB_P1_HISTORICAL_FINDINGS_REVALIDATION.md`.

## Audit packages

| Field | Value |
|-------|-------|
| `AUDIT_PACKAGES_TOTAL` | 14 |
| `AUDIT_PACKAGES_COMPLETED` | 14 |
| `AUDIT_PACKAGES_INCOMPLETE` | 0 |

## E2E scenario matrix

| Field | Value |
|-------|-------|
| `E2E_SCENARIOS_TOTAL` | 20 (SC-01–SC-20) |
| `E2E_SCENARIOS_ASSESSED` | 20 |
| `E2E_SCENARIOS_RUNTIME_VERIFIED` | 0 (blocked — see runtime gaps) |
| `E2E_SCENARIOS_BLOCKED_BY_EVIDENCE` | 20 |

Detail: `SUB_P1_E2E_SCENARIO_MATRIX.md`.

## Handoff reconciliation note

`CBE_P0_SUB_DEEP_AUDIT_HANDOFF.md` proposed seven SUB-A packages with different numbering than SUB P1 admission (14 packages). SUB P1 admission is authoritative; handoff objectives are mapped in package evidence without dropping surfaces (dual entitlement elevated to dedicated SUB-A03 per admission).