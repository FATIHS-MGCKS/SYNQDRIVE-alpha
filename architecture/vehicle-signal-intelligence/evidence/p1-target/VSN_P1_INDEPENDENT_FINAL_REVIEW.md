# VSN P1 — independent final review

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_VSN_P1_INDEPENDENT_FINAL_REVIEW` |
| **Reviewer model** | **Grok 4.7** (`GROK_4_7_HIGH` requested) |
| **Reviewed HEAD** | `ae785a33d247ee375e715b83b39420a65defbcae` |
| **Remote at review** | `origin/cursor/vsn-p1-target-architecture-a21b` **equals** that SHA |
| **PR** | [#2804](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2804) |
| **Mode** | Adversarial architecture and security review (read-only) |
| **Owner decisions** | **Not reopened** |
| **Implementation** | **Not authorized** |
| **STOP** | `AWAIT_OWNER_INDEPENDENT_P1_REVIEW` |

Code checks used the repository tree at review time (same commit as the SHA above for this branch tip).

## Owner Decision compliance (10/10)

| ID | Sealed choice | Compliant in sealed docs? | Notes |
|----|---------------|---------------------------|-------|
| OD-01 | C+ | **YES** | Existing Master Intelligence anchor; exactly VSN + VSI. Current UI is still seven tabs (`VsiMasterIntelligenceView.tsx`) — target only. |
| OD-02 | B | **YES** | Alias + deprecation. `vehicle.dto.ts` already has optional `licensePlate`; list contract mismatch remains a P0 defect to fix later. |
| OD-03 | A+ on-demand batches | **YES** | No quarterly mandate in sealed architecture. |
| OD-04 | A+ root + per-signal when needed | **YES** with gap | Predicate is not an algorithm. See **VSN-P1R-04**. |
| OD-05 | A | **YES** | Global mappings only. |
| OD-06 | A | **YES** | Labels default; technical ids in drawer. |
| OD-07 | Option D | **YES** | `HM_REFERENCE_IMPORT_VSN_v1`; SDK denied; gaps G-HM-01..06 kept; UNKNOWN stays UNKNOWN. Corpus **not** treated as complete. |
| OD-08 | C+ | **YES** | Owner fleet subset; sweep is a later operation. |
| OD-09 | C then B | **YES** | Registry before read-only UI. |
| OD-10 | C | **YES** | Doc baseline separate from runtime OBSERVED. |

**Compliance: 10/10.** No Owner Decision is contradicted.

## Independent technical verdict

**ACCEPT_WITH_CONDITIONS** as the **P1 architecture candidate**.

The design is coherent: one canonical key, provider mappings as children, HM-P4 reuse (`normalizeHmMqttTelemetryPayload` in `high-mobility-telemetry-normalize.util.ts`), DIMO writers left in place, declared / observed / current availability kept apart, HM intervals documented-only, migration includes existing `rawPayloadJson` consumers, gates are acyclic on paper, no new infrastructure is required.

Conditions are **non-blocking for accepting the design**. They are **binding before any implementation admission (G5)**.

## Independent security verdict

**ACCEPT_WITH_CONDITIONS.**

No new trust boundary, secret, or production mutation is introduced by the documents. Existing Master VSI reads are `MASTER_ADMIN` and org-scoped (`vsi-master-intelligence-read.controller.ts`). MFA step-up is **owner-deferred in code** and must stay that way until a separate Owner decision — P1 must not invent MFA.

Conditions: future signal drill-through stays on the same org/vehicle path model; VSN must not become a second writer of active telemetry links; imported HM text is untrusted reference data (provenance + UNKNOWN), not an authorization source.

## Findings

| ID | Severity | Blocking architecture accept? | Blocking G5 implementation? | Evidence |
|----|----------|-------------------------------|-----------------------------|----------|
| **VSN-P1R-01** | Medium | No | **Yes** — clarify before coding | Architecture principle 6 says “VSN materialization **selects** that link.” Data model says **VO** enforces exclusivity. DB unique index `uq_data_source_link_active` is `(vehicle_id, source_type, source_subtype, is_active)` (`20260408120000_high_mobility_phase1`). That allows **DIMO and HM both active**, and two HM subtypes both active. HM-OWN-04 is a **target**, not current schema fact (already tracked on P0/HM). **Writer must be VO (or HM link service), not VSN.** |
| **VSN-P1R-02** | Low | No | No | Closeout inside `ae785a33…` sets `REMOTE_HEAD_SHA` to `bad91a445…` (parent), not itself. Process drift only. |
| **VSN-P1R-03** | Low | No | No | Gate set G1/G1b/G1c/G2/G2a/G3/G3a/G3b/G4/G5/G6 is heavier than the product. Acyclic split (declared import ≠ OBSERVED cert) is correct. Do not add more gates in P2. |
| **VSN-P1R-04** | Medium | No | **Yes** | OD-04 “when root revision cannot reconstruct” has no deterministic rule. Before G5, define: persist per-signal `mapping_id` when more than one ACTIVE mapping exists for the key **or** the signal does not use the profile head revision. |
| **VSN-P1R-05** | Low | No | Watch | Separate `vsn_hm_declared_delivery` vs mapping rows is justified (model/package/trigger cardinality ≠ native path). Do not also store a third interval copy on the mapping row. |
| **VSN-P1R-06** | Medium | No | **Yes** (QA) | `llms-full.txt` is a GitBook export, not a schema. Extraction can mis-parse tables. Policy already forbids fabricating coverage. G3b QA must fail closed to **UNKNOWN**. Do not vendor HMKit. Do not profile live intervals. |
| **VSN-P1R-07** | Low | No | No | Seven-tab UI and widespread `rawPayloadJson` reads are **current** code. P1 correctly describes a target and a strangler. P0 G2 blockers stay open. |
| **VSN-P1R-08** | Low | No | **Yes** | New VSN read APIs must keep `@Roles('MASTER_ADMIN')` and `organizations/:organizationId` scoping. Global catalog rows are not tenant data; vehicle drill-through is. |
| **VSN-P1R-09** | Info | No | No | FEUX sign-off (G1b) is still open. Accepting architecture does not sign the visual redesign. |
| **VSN-P1R-10** | Info | No | No | Full Auto API JSON (~2.5 MiB) should stay **pinned by commit**, not copied into git, until an import job exists. Zero new databases. |

**Blocking findings for P1 architecture acceptance: none.**

**Blocking findings for implementation admission: VSN-P1R-01, VSN-P1R-04, VSN-P1R-06, VSN-P1R-08** (design clarifications and controls, not new Owner Decisions).

## Scope checklist

| # | Topic | Result |
|---|--------|--------|
| 1 | Single canonical authority | Sound. No provider-specific canonical aliases. |
| 2 | HM-P4 / DIMO reuse | Sound. Normalizer exists; VSN must not copy it. |
| 3 | Exclusive telemetry provider | **Target only.** Schema does not enforce one provider. See VSN-P1R-01. |
| 4 | Revisions, units, transforms, provenance | Sound. OD-04 rule underspecified (VSN-P1R-04). |
| 5 | Public HM import | Sound policy. Corpus incomplete by design (G-HM-01..06). |
| 6 | Declared / observed / current | Sound. Documented interval must not imply OBSERVED. |
| 7 | Consumer migration / rollback | Sound strangler; append-only rollback. Completeness is **not** proven (P0 G2). |
| 8 | Data model simplicity | Acceptable. Avoid a third interval store (VSN-P1R-05). |
| 9 | Two-tab FEUX | IA matches OD-01. Visual sign-off still open (VSN-P1R-09). |
| 10 | Signal-centric rows + drill-through | Matches seal. |
| 11 | RBAC / tenant / evidence | Existing pattern is adequate if reused (VSN-P1R-08). |
| 12 | DAG / sequencing / cert | Acyclic as written. G2 and G3 stay **NOT_READY**. G5 **DENIED**. |
| 13 | Cost / infrastructure | Holds if import is offline pins + existing Postgres. |
| 14 | Ten Owner Decisions | **10/10.** |

## Preserved P0 production gates (not closed)

- Native OBSERVED production proof — **BLOCKER** for full certification (G2).
- Production ClickHouse counts — **BLOCKER**.
- HM production deploy parity — **BLOCKER**.
- Master UI runtime verification — **BLOCKER** until implementation.
- Fleet `availableSignals` union — **DEFERRAL** (OD-08 subset).
- Empirical HM interval profiling — **not required** and **not authorized**.

## Recommendations

| Question | Recommendation |
|----------|----------------|
| **P1 architecture acceptance** | **ACCEPT** the sealed candidate at `ae785a33d247ee375e715b83b39420a65defbcae` as the architecture baseline, **with the non-blocking findings above recorded**. Do not merge from this review. Do not freeze the catalog. Do not authorize implementation. |
| **P2 master plan readiness** | **NOT_READY.** G4 still needs Owner acceptance of this review plus an admitted first slice. P2 planning may **reference** this candidate; it must not treat G2/G3/G5 as closed. |

## Overengineering called out

- Extra certification gate names beyond G1–G6 (VSN-P1R-03).
- Risk of duplicating HM interval fields on both mapping and delivery rows (VSN-P1R-05).
- Vendoring the full Auto API JSON into the repo before an importer exists (VSN-P1R-10).

Not overengineered: separate declared-delivery rows, ontology revision batches, read-only VSN before edit, UNKNOWN policy.
