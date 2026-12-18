# VSN P2 — phase and subphase execution matrix

**Plan:** [`../../plans/VSN_P2_MASTER_IMPLEMENTATION_PLAN.md`](../../plans/VSN_P2_MASTER_IMPLEMENTATION_PLAN.md) · **Autonomy:** [`VSN_P2_AUTONOMY_RECONCILIATION.md`](VSN_P2_AUTONOMY_RECONCILIATION.md) · **IMPLEMENTATION_AUTHORIZED:** NO

Legend: **Entry** = prerequisites · **Exit** = evidence · **Parallel** = may overlap only where DAG allows · **Owner** = milestones **outside** per-subphase approval (see reconciliation doc).

## PH0 — Plan admission and execution charter

| Sub | Work | Entry | Exit | Write scope |
|-----|------|-------|------|-------------|
| PH0.1 | Independent P2 plan review + Owner ack | P1 on `main`; reconciliation on PR | Review record; Owner ready for unified admission | Plan docs only |
| PH0.2 | Unified Owner Plan Admission | PH0.1 | **One** charter: **G4 + G5** for PH1–PH8 + autonomous merge policy (**not** G3/G6) | [`VSN_P2_OWNER_PLAN_ADMISSION_CHARTER.md`](VSN_P2_OWNER_PLAN_ADMISSION_CHARTER.md) |
| PH0.3 | Coordinator manifest | PH0.2 granted | `write_scope` per PH; governance = **`origin/main` at execution time**; §9 merge gates | Coordinator evidence |

**Acceptance:** MOI fragment; §48 subphases in [`VSN_P2_SUBPHASE_COVERAGE_MATRIX.md`](VSN_P2_SUBPHASE_COVERAGE_MATRIX.md); **no** per-phase G5 re-approval.

---

## PH1 — HM and production baseline reconciliation (Package 1)

| Sub | Work | Entry | Exit | Write scope |
|-----|------|-------|------|-------------|
| PH1.1 | HM contract verification | HM plan on `main`; read-only | Matrix: HM-P4/P5/P8 vs VSN needs; **no HM code edits** | VSN evidence only |
| PH1.2 | Production read-only baseline | SSH preflight per DSRG | `evidence/p2-master/PRODUCTION_BASELINE_*.md` gaps recorded | Evidence only |
| PH1.3 | Exclusive link assessment | P0 HM alignment | Document: `uq_data_source_link_active` vs HM-OWN-04; **VO/HM** remediation slice id (**VSN-P1R-01**) | VSN + **coordinate** VO issue |
| PH1.4 | Post-deploy SHA reconcile | Latest `main` deploy SHA known | Compare prod vs repo; no mutation | Evidence |

**Acceptance:** [`VSN_P2_PH1_IMPLEMENTATION_START_GATE.md`](VSN_P2_PH1_IMPLEMENTATION_START_GATE.md) **PASS**; HM workstream **not** modified; exclusivity owner = VO/HM documented (PH1.3).

**Parallel:** None until PH1.3 complete.

**Implementation block:** No PH2 import executables or PH3+ product code until PH1 gate **PASS** (binary; **no** worker gap-note substitute; **no** HM deferral authorized).

---

## PH2 — Provider reference inventory (Package 2)

| Sub | Work | Entry | Exit | Write scope |
|-----|------|-------|------|-------------|
| PH2.1 | DIMO inventory complete | P0B JSON baseline | Updated inventory artifact + diff vs P0B | `architecture/.../evidence/`, optional tooling scripts |
| PH2.2 | FSD / VLS / CH evidence | P0 reconciled counts | CH production counts when available (**G2**); no inference | Evidence |
| PH2.3 | `HM_REFERENCE_IMPORT_VSN_v1` | Manifest on `main` | Offline blobs + `MANIFEST` SHA; import job **design** | `reference/hm/` or evidence pins |
| PH2.4 | Extraction QA pipeline | PH2.3 | Fail-closed UNKNOWN; provenance on every row (**VSN-P1R-06**) | Import tooling |
| PH2.5 | Ruptela supplemental | Owner scope | Reference-only rows; not DIMO capability inference | Evidence |
| PH2.6 | OEM/model/package/interval rows | PH2.3–4 | Sparse matrix; G-HM gaps explicit | Registry seed **draft** |

**Acceptance:** G3b QA sign-off; no Airtable; no HM SDK at runtime; synthetic DIMO paths forbidden.

**Parallel:** PH2.1 ∥ PH2.3 after PH1 exit only; **PH3 forbidden** until **all** PH2 subphases exit (**no DIMO-only bypass**).

---

## PH3 — Canonical ontology and signal registry (Package 3)

| Sub | Work | Entry | Exit | Write scope |
|-----|------|-------|------|-------------|
| PH3.1 | Ontology revision store | Unified **G5** + **PH2 phase exit** + PH1 exit | Migration + 21-key baseline + revision metadata | `backend/.../vehicle-signal-intelligence`, prisma |
| PH3.2 | Mapping registry CRUD (internal) | PH3.1 | `vsn_provider_signal_mapping_*`; unit transforms validated | VSN module |
| PH3.3 | HM declared delivery rows | PH2.6 | Separate table; **no** duplicate interval on mapping (**VSN-P1R-05**) | VSN module |
| PH3.4 | Read APIs (registry) | PH3.2 | MASTER_ADMIN read; pagination; no tenant leak on catalog | Controllers per **VSN-P1R-08** |
| PH3.5 | Profile mapping revision rules | PH3.2 | **VSN-P1R-04** algorithm in code + tests | VSI profile writers |
| PH3.6 | Consumer registry seed | P0 trace JSON | `vsn_module_consumer_registry` rows STATIC class | VSN module |

**Acceptance:** Unit tests mapping revision reconstruction; `npm test` VSN module; i18n keys **not** required until PH6.

**Parallel:** PH3.6 ∥ PH3.2 after PH3.1.

**Owner:** OD-03 batch when keys beyond 21 approved; **G3a** scope before freeze claims.

---

## PH4 — VSI intelligence and evidence (Package 4)

| Sub | Work | Entry | Exit | Write scope |
|-----|------|-------|------|-------------|
| PH4.1 | Declared / observed / availability axes | PH3.2; PH1.3 exclusivity record | Evaluator uses registry; **no persisted materialization** until active link resolved (**VSN-P1R-01**) | VSI services |
| PH4.2 | Historical availability | Existing revision history | As-of queries unchanged contract | VSI read |
| PH4.3 | FSD vs native separation | P0 FSD evidence | Zero native OBSERVED not mislabeled; synthetic fingerprint explicit | VSI + FSD guards |
| PH4.4 | Source timestamps | VDC/VLS contract | `sourceTimestamp` / provenance labels in UI contract | VSI DTOs |
| PH4.5 | DIMO empirical cadence | Composer path | No HM empirical profiling | VSI |
| PH4.6 | Evidence / ledger semantics | PH4.1 | Single timeline model in VSI tab spec | FE contract doc |

**Acceptance:** VSI PG specs + registry guard tests; **materialization fail-closed** on ambiguous multi-provider links (limitation codes; **no** silent provider pick; VO/HM retains link authority).

**Parallel:** PH4.1 starts after PH3.2; PH4 ∥ PH5 partial after PH3.5.

**External:** HM-P4 on production for HM empirical paths (**not** blocking declared metadata).

---

## PH5 — Consumer integration and migration (Package 5)

| Sub | Work | Entry | Exit | Write scope |
|-----|------|-------|------|-------------|
| PH5.1 | Full consumer registry | PH3.6; P0 trace | Active/inactive/planned usage per module | VSN + domain PRs |
| PH5.2 | Direct dependency audit | PH5.1 | List all `rawPayloadJson` native reads | Evidence |
| PH5.3 | Module slice M1 | PH4.1; admitted module | Profile enrichment flag | Per-module |
| PH5.4 | Module slice M2–M3 | PH5.3 | **Existing** consumers migrated; CI guard no new bypasses | Per-module |
| PH5.5 | M4 retirement | G2a per module; **VSN-P1R-01** re-verified | Duplicate maps removed; exclusivity tests green | Per-module |

**Acceptance:** Per-module regression tests; trace STATIC hits → zero before M4.

**Parallel:** One module per Worker after PH5.2.

---

## PH6 — Master Admin UI/UX (Package 6)

| Sub | Work | Entry | Exit | Write scope |
|-----|------|-------|------|-------------|
| PH6.1 | Two-tab shell | FEUX **read-first** complete; PH3.4 APIs (**G1b not** entry) | VSN+VSI under existing Intelligence anchor (**OD-01**) | `frontend/src/master/intelligence/**` |
| PH6.2 | VSN read-only table | PH6.1 | One row per canonical signal | FE + i18n 9 locales |
| PH6.3 | Signal detail drawer | PH6.2 | Nested provider mappings + HM intervals | FE |
| PH6.4 | Vehicle/model views | PH6.2 | Signal-filtered drill-through all providers | FE + APIs |
| PH6.5 | `licensePlate` alias | **OD-02** | API + UI contract tests | Backend DTO + FE |
| PH6.6 | VSI tab consolidation | PH6.1 **and PH4.6** | 7-tab legacy removed/redirected; timeline semantics from PH4.6 contract | FE |
| PH6.7 | Date/time UX | i18n | Locale-aware; de explicit clarity | FE i18n |

**Acceptance:** Playwright Master intelligence smoke; `npm run i18n:check`; **keyboard navigation** and **accessible names** (`aria-label` / visible labels) on VSN table and nested drawer per SHARED_DESIGN_SYSTEM; **G1b** at **PH6 phase merge** (not per subphase).

**Parallel:** PH6.2 after PH6.1 + PH3.4; PH6.6 after PH6.1 + **PH4.6** (not blocked on PH6.2).

---

## PH7 — Security and quality (Package 7)

| Sub | Work | Entry | Exit | Write scope |
|-----|------|-------|------|-------------|
| PH7.1 | RBAC regression | PH3.4, PH6 | Security specs MASTER_ADMIN + org paths | Tests |
| PH7.2 | Import fail-closed tests | PH2.4 | UNKNOWN injection cases | Tests |
| PH7.3 | PG integration | PH3–5 | S4A-relevant suites if schema touched | CI |
| PH7.4 | CH integration | PH4 | When HF claims; production counts if **G2** open | CI / evidence |
| PH7.5 | UI integration | PH6 | P2B manifest cases updated | CI |

**Acceptance:** Exact-HEAD CI green on phase branch; no new gate names.

---

## PH8 — Final certification and handoff (Package 8)

| Sub | Work | Entry | Exit | Write scope |
|-----|------|-------|------|-------------|
| PH8.1 | G5 condition verification | PH7 | VSN-P1R-01/04/06/08 evidence closed | Certification doc |
| PH8.2 | P0 G2 obligations | PH7 | OBSERVED/CH/HM parity/UI per scope or documented deferral | Evidence |
| PH8.3 | Independent program review | PH8.1 | Final architecture + security review (also at PH2/PH3/PH6 merges) | Evidence |
| PH8.4 | FEUX rollup | PH6 merge **G1b** artifact | Attestation only unless scope changed | FEUX evidence |
| PH8.5 | Owner deploy | DSRG | **Owner instruction only**; post-deploy health | Ops |
| PH8.6 | G6 attestation | PH8.5 | Production certification record | DSRG evidence |

**Acceptance:** Coordinator merge §9; **no** autonomous deploy.

**STOP after PH8:** Program complete or next Owner scope (catalog maintenance).