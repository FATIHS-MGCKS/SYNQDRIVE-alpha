# VSN P1 — migration and backwards compatibility

**IMPLEMENTATION_AUTHORIZED:** NO — strategy only.

**Seal:** [`VSN_P1_FINAL_OWNER_DECISION_SEAL.md`](VSN_P1_FINAL_OWNER_DECISION_SEAL.md) — migrate **existing** consumers, not new-path-only.

## Phased consumer cutover (strangler)

| Phase | Name | Scope | Safety |
|-------|------|-------|--------|
| M0 | Registry truth | Publish consumer registry + mapping drafts in **read-only** VSN UI | No runtime change |
| M1 | Profile enrichment | VSI materialization uses VSN mappings for paths already in profiles | Feature flag default OFF |
| M2 | Resolver expansion | Domains move **existing and new** code paths to resolver/profile gates **module-by-module** | Owner slices per module; **no new-path-only rule** |
| M3 | Direct read deprecation | Lint/CI guard: no new `rawPayloadJson` native reads; **scheduled retirement** of grandfathered hits per key | P0 consumer trace drives backlog |
| M4 | Legacy retirement | Remove duplicate native maps after trace shows zero STATIC hits for module | Requires **G2a** module subset — not full G2 |

**P0 input:** [`P0_RECONCILIATION_CONSUMER_TRACE.json`](../p0-reconciliation/P0_RECONCILIATION_CONSUMER_TRACE.json) seeds M0 rows.

**Admission order (**VSN-OD-09**):** M0/M1 data foundation (**C**) before Master two-tab UI (**B**).

## Backwards compatibility

| Surface | Rule |
|---------|------|
| Internal inspection APIs | Additive fields only until module cutover slice admitted |
| Profile contract v2 | v3 adds canonical mapping revision id + per-signal refs — readers tolerate missing |
| DIMO processors | No projection changes in VSN design phase |
| HM-P4 | No contract change from VSN |
| Master 7-tab routes | Redirect to VSN/VSI under **same** Master Intelligence anchor |

## Dual HM app / multi-link legacy

- **Not migrated by VSN** — HM-P2/P3 + VO exclusivity enforce target; VSN reads **active telemetry link** chosen by VO policy.
- Until production converged: profiles show limitation `LEGACY_MULTI_LINK_ACTIVE` (existing pattern).

## FSD / APDS

- FSD continues LISTED/OBSERVED orchestration; gains **mapping registry guard** in M1.
- APDS remains read-only VSI consumer; no VSN poll scheduling.

## Rollback

- Mapping revisions are **append-only**; rollback = activate previous revision pointer, not delete rows.
- Feature flags per phase; no broad DB restore.

## Certification coupling (acyclic)

- Phase **M0/M1** declared metadata may use **`HM_REFERENCE_IMPORT_VSN_v1`** without G2 native OBSERVED proof.
- Phase **M4** per-module retirement requires **G2a** for that module only — not G3 catalog freeze.
- See [`VSN_P1_DEPENDENCY_GATES.md`](VSN_P1_DEPENDENCY_GATES.md).