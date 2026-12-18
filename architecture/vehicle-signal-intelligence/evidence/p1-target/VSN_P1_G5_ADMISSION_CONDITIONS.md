# VSN P1 — binding G5 admission and P2 planning conditions

**Status:** **OWNER-ACCEPTED** carry-forward from independent review.  
**Architecture baseline (immutable):** `ae785a33d247ee375e715b83b39420a65defbcae`  
**Seal:** [`VSN_P1_FINAL_ARCHITECTURE_ACCEPTANCE.md`](VSN_P1_FINAL_ARCHITECTURE_ACCEPTANCE.md)

Changes to accepted architecture content require **delta review** against the baseline SHA above.

## Binding conditions (mandatory before `IMPLEMENTATION_AUTHORIZED`)

### VSN-P1R-01 — Exclusive provider-link authority

| Requirement | Detail |
|-------------|--------|
| **Writer** | **VO / HM vehicle-link services** own activation and deactivation of `VehicleDataSourceLink` — **not** VSN materialization. |
| **Invariant** | At most one **active telemetry provider** per vehicle at materialization time (HM-OWN-04 target semantics). |
| **Implementation** | Do not claim schema today enforces cross-provider exclusivity (`uq_data_source_link_active` is per `source_type` / `source_subtype`). Any enforcement change is a **VO/HM** slice, not VSN catalog work. |
| **VSN role** | Read active link chosen by VO policy; surface limitations when legacy multi-link persists. |

### VSN-P1R-04 — Deterministic mapping revision reconstruction

| Requirement | Detail |
|-------------|--------|
| **Profile root** | Store global `mapping_revision` + ontology revision pin. |
| **Per-signal refs** | Persist `mapping_id` + `mapping_revision` on profile signal rows when **either**: more than one `ACTIVE` mapping exists for `(canonical_key, ontology_revision)`, **or** the signal’s effective mapping differs from the profile head revision. |
| **Reconstruction** | Given profile JSON + head revision, effective mapping set must be **uniquely derivable** without inference. |

### VSN-P1R-06 — HM reference extraction fails closed

| Requirement | Detail |
|-------------|--------|
| **Corpus** | `HM_REFERENCE_IMPORT_VSN_v1` public pins only. |
| **QA** | Import job validates row-level `source_ref`; ambiguous parse → **`UNKNOWN`** / `coverage_status: UNKNOWN`. |
| **Forbidden** | Fabricating OEM/model/package coverage; empirical HM interval profiling; Airtable; production SDK runtime dependency. |
| **Gaps** | Preserve **G-HM-01 … G-HM-06** in registry and UI. |

### VSN-P1R-08 — RBAC and organization scoping

| Requirement | Detail |
|-------------|--------|
| **RBAC** | New VSN read APIs: `@Roles('MASTER_ADMIN')` + `RolesGuard` (same class as `VsiMasterIntelligenceReadController`). |
| **Scope** | Vehicle drill-through paths remain `organizations/:organizationId/vehicles/:vehicleId/...`. |
| **MFA** | Do not arm MFA step-up on VSN/VSI reads until separate Owner decision (existing deferral). |
| **Catalog** | Global mapping rows are platform catalog; only **vehicle/org paths** carry tenant data. |

## Additional preserved requirements (non-binding list items, still in force)

| Topic | Rule |
|-------|------|
| Interval storage | **No duplicated** HM interval fields on mapping rows when `vsn_hm_declared_delivery` holds model/package/signal rows (VSN-P1R-05). |
| Certification gates | **Do not add** new gate IDs beyond documented G1–G6 extensions (VSN-P1R-03). |
| P0 evidence | G2 blockers (OBSERVED, CH, HM parity, UI runtime) remain until separate attestation (OD-10). |
| Other review findings | VSN-P1R-02, 07, 09, 10 remain informational — not waived. |

## P2 planning eligibility

**Eligible after Owner merge** of PR #2804 to `main` — **planning only**.  
**P2 final admission:** **NOT AUTHORIZED** by P1 acceptance.  
**Catalog freeze:** **NOT AUTHORIZED**.