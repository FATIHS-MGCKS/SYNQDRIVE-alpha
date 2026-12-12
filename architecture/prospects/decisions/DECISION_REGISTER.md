# PRS — Owner decision register (canonical)

**P0 historical recommendations:** [P0_HISTORICAL_RECOMMENDATIONS.md](P0_HISTORICAL_RECOMMENDATIONS.md) (superseded, not approval).

**Owner approval date (strategic):** 2026-12-11  
**Owner decisions consolidated:** **20 / 20** (PRS-OD-001 … PRS-OD-020)  
**P1 admission:** Architecture and documentation only — **NOT** product implementation.

| ID | Approved option | Canonical name | Owner status | Approval date |
|----|-----------------|----------------|--------------|---------------|
| PRS-OD-001 | **C** | HYBRID_MODERNIZATION | **APPROVED** | 2026-12-11 |
| PRS-OD-002 | **C** | BIDIRECTIONAL_RESEARCH_CONTRACT | **APPROVED** | 2026-12-11 |
| PRS-OD-003 | **C** | HYBRID_DATA_ARCHITECTURE | **APPROVED** | 2026-12-11 |
| PRS-OD-004 | **A** | FULL_AI_INTEGRATION | **APPROVED** | 2026-12-11 |
| PRS-OD-005 | **B** | PROFESSIONAL_ACQUISITION_PIPELINE | **APPROVED** | 2026-12-11 |
| PRS-OD-006 | **C** | HYBRID_DETAIL_ARCHITECTURE | **APPROVED** | 2026-12-11 |
| PRS-OD-007 | **C** | GUIDED_CUSTOMER_CONVERSION | **APPROVED** | 2026-12-11 |
| PRS-OD-008 | **B** | PLATFORM_GLOBAL | **APPROVED** | 2026-12-11 |
| PRS-OD-009 | **B+** | CERTIFICATION_ORIENTED_COMPLIANCE | **APPROVED** (modified) | 2026-12-11 |
| PRS-OD-010 | **B** | ASSISTED_OUTREACH | **APPROVED** | 2026-12-11 |
| PRS-OD-011 | **B** | POLICY_BASED_RETENTION | **APPROVED** | 2026-12-11 |
| PRS-OD-012 | **B** | CONDITIONAL_AUTONOMOUS_EXECUTION | **APPROVED** | 2026-12-11 |
| PRS-OD-013 | **B** | DETERMINISTIC_ENTITY_RESOLUTION | **APPROVED** | 2026-12-11 |
| PRS-OD-014 | **B** | CONTROLLED_IMPORT_AND_SYNCHRONIZATION | **APPROVED** | 2026-12-11 |
| PRS-OD-015 | **C** | HYBRID_AI_LEAD_SCORING | **APPROVED** | 2026-12-11 |
| PRS-OD-016 | **B** | INTEGRATED_ACQUISITION_TASK_MANAGEMENT | **APPROVED** | 2026-12-11 |
| PRS-OD-017 | **B** | GEOGRAPHIC_PROSPECT_VIEW | **APPROVED** | 2026-12-11 |
| PRS-OD-018 | **B (modified)** | SHARED_INFRASTRUCTURE_EXISTING_MISTRAL | **APPROVED** | 2026-12-11 |
| PRS-OD-019 | **B** | FULL_EVIDENCE_BASED_CERTIFICATION | **APPROVED** | 2026-12-11 |
| PRS-OD-020 | **B** | GOVERNED_AUTONOMOUS_EXECUTION | **APPROVED** | 2026-12-11 |

---

## PRS-OD-001 — HYBRID_MODERNIZATION (Option C)

**Approved semantics:** Preserve sound backend/components; replace defective UI mock paths; wire full MA frontend to canonical APIs; enforce current MA UI/UX standards; remove fictional transitions; allow component-level redesign without full module rewrite.

| | |
|-|-|
| **Findings** | PRS-F-001, F-005, F-012, F-014, F-015 |
| **Dependencies** | Master Admin UI/UX authority; `api.prospects`; Platform Admin KPI |
| **Invariants** | Single API source of truth; no client-only prospect arrays |
| **Exclusions** | Big-bang UI rewrite without reuse |
| **Acceptance** | List/detail/import surfaces load from API; mock CSV string removed |
| **Evidence** | [MASTER_ADMIN_UI_UX_CONTRACT.md](../MASTER_ADMIN_UI_UX_CONTRACT.md); P0 [FINDINGS_REGISTER.md](../FINDINGS_REGISTER.md) |

---

## PRS-OD-002 — BIDIRECTIONAL_RESEARCH_CONTRACT (Option C)

**Approved semantics:** Backend-owned versioned CSV contract; empty template download (headers only); downloadable machine-readable field spec for ChatGPT; explicit types/required/optional/semantics; all 27 historical business fields without silent loss; 30-column P0 draft = minimum semantic baseline (not finalized); research export + controlled re-import; protect CRM fields from external overwrite; contract evolution with backward compatibility.

| | |
|-|-|
| **Findings** | F-002, F-003, F-008, F-013, F-020 |
| **Dependencies** | [CSV_RESEARCH_CONTRACT_V1.md](../CSV_RESEARCH_CONTRACT_V1.md) |
| **Invariants** | Two export purposes (research vs compliance); formula-injection safe |
| **Exclusions** | Finalizing v1 without Owner parameter closure on version pinning |
| **Acceptance** | Documented v1 spec + fixtures; round-trip tests in P8 |
| **Evidence** | [fixtures/research-schema.v1.json](../fixtures/research-schema.v1.json) |

---

## PRS-OD-003 — HYBRID_DATA_ARCHITECTURE (Option C)

**Approved semantics:** Typed relational canonical data; structured contacts/locations/sources/activities/tasks; versioned research snapshots; research vs CRM field ownership; searchable business fields; no JSON blob as sole authority; no duplicate canonical values without projection ownership.

| | |
|-|-|
| **Findings** | F-007, F-009, F-016, F-017 |
| **Dependencies** | [CANONICAL_DATA_MODEL.md](../CANONICAL_DATA_MODEL.md) |
| **Acceptance** | Research/CRM write matrix implemented in P3+ |

---

## PRS-OD-004 — FULL_AI_INTEGRATION (Option A) — **Overrides P0 Option C** — **OWNER_AMENDED_SCOPE (2026-12-11)**

**Historical approval (2026-12-11):** Full Mistral integration for acquisition intelligence (not simulated UI).

**Owner amendment (PRS-OP-003 Option B, same date):** SYNQDRIVE does **not** require autonomous AI lead generation. Mistral research is **exclusive to already persisted prospects** after CSV/manual import and identity admission. Intended workflow:

1. External research via ChatGPT or other manually controlled tools.
2. Completion of canonical empty CSV template.
3. Controlled CSV import.
4. Prospect persistence after validation/entity resolution.
5. **Optional** intensive Mistral research on **existing** `prospectId`(s).
6. Human review of proposals.
7. Authorized admission to canonical research records.

**Amended semantics:** Intensive verification, enrichment, refresh, website/digital analysis, structured field proposals, source-backed assessments, contradiction detection, sales-intelligence drafts (non-authoritative), individual and **batch** jobs on existing prospects; native Mistral `web_search` where separately admitted for lawful operational use; **proposals only** until admission; **no** autonomous prospect record creation; **no** autonomous discovery of net-new prospects; no autonomous CRM/lifecycle/outreach/conversion writes.

| | |
|-|-|
| **Findings** | F-004 |
| **Dependencies** | PRS-OD-018; PRS-OP-003/004; [MISTRAL_INTEGRATION_CONTRACT.md](../MISTRAL_INTEGRATION_CONTRACT.md) |
| **Exclusions** | P0 delete-AI recommendation; autonomous AI lead discovery (CAPABILITY-C) |

**Amendment evidence:** [evidence/P1_OWNER_PARAMETER_CONSOLIDATION.md](../evidence/P1_OWNER_PARAMETER_CONSOLIDATION.md)

---

## PRS-OD-005 — PROFESSIONAL_ACQUISITION_PIPELINE (Option B) — **Not Option C**

**Approved semantics:** Backend-owned lifecycle; explicit transitions; status history; assignment; follow-up tasks; separate lifecycle vs research vs AI job vs score vs priority vs contact eligibility. **Proposed status names** (NEW, QUALIFIED, CONTACTED, …) are technical parameters for P1 contract — not independently immutable Owner literals. Non-linear sales supported; no advanced lifecycle scope.

| | |
|-|-|
| **Findings** | F-006 |
| **Dependencies** | [ACQUISITION_LIFECYCLE_CONTRACT.md](../ACQUISITION_LIFECYCLE_CONTRACT.md) |

---

## PRS-OD-006 — HYBRID_DETAIL_ARCHITECTURE (Option C)

**Approved semantics:** Quick View drawer + routable detail page; deep links; refresh-safe; shared API/logic; Organizations/Vehicles UX parity.

| | |
|-|-|
| **Findings** | F-010 |
| **Dependencies** | Master Admin routing; [MASTER_ADMIN_UI_UX_CONTRACT.md](../MASTER_ADMIN_UI_UX_CONTRACT.md) |

---

## PRS-OD-007 — GUIDED_CUSTOMER_CONVERSION (Option C)

**Approved semantics:** Explicit MA initiation; org lookup/duplicate prevention; create vs link; validated transfer; Organizations authority owns org creation; Catalog/Billing/Users own respective steps; idempotent orchestration; preserve history; distinguish CONVERTED linkage vs commercial activation.

| | |
|-|-|
| **Findings** | F-011 |
| **Dependencies** | [CUSTOMER_CONVERSION_CONTRACT.md](../CUSTOMER_CONVERSION_CONTRACT.md) |
| **Exclusions** | Direct Prisma org creation bypass |

---

## PRS-OD-008 — PLATFORM_GLOBAL (Option B)

**Approved semantics:** Platform-global prospects; SYNQDRIVE-internal acquisition; IAM permissions default deny; no org-customer CRM for prospects.

| | |
|-|-|
| **Findings** | F-001 (scoping) |
| **Dependencies** | IAM authority; [SECURITY_COMPLIANCE_CONTRACT.md](../SECURITY_COMPLIANCE_CONTRACT.md) |

---

## PRS-OD-009 — CERTIFICATION_ORIENTED_COMPLIANCE (Modified B+)

**Approved semantics:** Lean privacy/security architecture reusing central IAM/MFA/compliance; minimization; lawful basis documentation; provenance; DSAR/erasure/objection; audit; encryption; AI processor assessment; legal/production gates separate; **no** duplicate enterprise compliance dashboard; **no** legal determinations fabricated in engineering docs.

| | |
|-|-|
| **Dependencies** | [SECURITY_COMPLIANCE_CONTRACT.md](../SECURITY_COMPLIANCE_CONTRACT.md); ENGINEERING_COMPLIANCE_STANDARD |

---

## PRS-OD-010 — ASSISTED_OUTREACH (Option B) — **OWNER_AMENDED_SCOPE (2026-12-11)**

**Historical approval:** Assisted outreach with manual execution.

**Owner amendment (PRS-OP-012 Option A — Manual Compliance, same date):** Lean manual contact-management workflow. **No** new automated channel-specific legal decision engine; **no** automated outbound messages or campaigns.

**Amended semantics:** Manual contact initiation by authorized Master Admins; display authorized business contact data; **manual** documentation of contact eligibility, objections, and restrictions; manual activity recording; AI-assisted conversation preparation and **draft** texts only; existing IAM, MFA, audit, and **binding suppression** controls remain authoritative; Mistral must not issue legal contact approval; manual eligibility records do **not** establish legal permission alone.

| | |
|-|-|
| **Dependencies** | [SECURITY_COMPLIANCE_CONTRACT.md](../SECURITY_COMPLIANCE_CONTRACT.md); [ACTIVITIES_TASKS_CONTRACT.md](../ACTIVITIES_TASKS_CONTRACT.md) |
| **Exclusions** | Option B/C automated compliance engines; outbound integrations without legal admission |

**Amendment evidence:** [evidence/P1_OWNER_PARAMETER_CONSOLIDATION.md](../evidence/P1_OWNER_PARAMETER_CONSOLIDATION.md)

---

## PRS-OD-011 — POLICY_BASED_RETENTION (Option B)

**Approved semantics:** Central retention policies; review-due; archival/deletion; DSAR export/erasure; suppression minimization; reuse schedulers/audit; include AI/import artifacts. **Retention periods** = separate legal/Owner approval.

---

## PRS-OD-012 — CONDITIONAL_AUTONOMOUS_EXECUTION (Option B)

**Approved semantics:** P1/P2 docs Owner-controlled; autonomous implementation only after P2 admission; fail-closed merge; separate production admission. **Does not** grant P1 product implementation.

---

## PRS-OD-013 — DETERMINISTIC_ENTITY_RESOLUTION (Option B)

**Approved semantics:** Canonical company identity; normalized identifiers; deterministic rules; ambiguous → review; race-safe dedup; controlled merge; AI cannot auto-merge.

| | |
|-|-|
| **Dependencies** | [ENTITY_RESOLUTION_CONTRACT.md](../ENTITY_RESOLUTION_CONTRACT.md) |

---

## PRS-OD-014 — CONTROLLED_IMPORT_AND_SYNCHRONIZATION (Option B)

**Approved semantics:** Real upload; server parse/validate; preview; selective admission; idempotency; transactional consistency; import history; shared validation for CSV/manual/Mistral. **No** external CRM sync.

| | |
|-|-|
| **Dependencies** | [IMPORT_SYNCHRONIZATION_CONTRACT.md](../IMPORT_SYNCHRONIZATION_CONTRACT.md) |

---

## PRS-OD-015 — HYBRID_AI_LEAD_SCORING (Option C)

**Approved semantics:** Deterministic 0–100 score with versioned rules; AI qualitative intelligence separate; manual priority distinct; AI cannot overwrite canonical score; unknown ≠ negative evidence. **Weights/thresholds** = technical proposals.

| | |
|-|-|
| **Dependencies** | [LEAD_SCORING_CONTRACT.md](../LEAD_SCORING_CONTRACT.md) |

---

## PRS-OD-016 — INTEGRATED_ACQUISITION_TASK_MANAGEMENT (Option B)

**Approved semantics:** Activities, notes, tasks, assignments, reminders, notification reuse; no autonomous AI task scheduling.

| | |
|-|-|
| **Dependencies** | [ACTIVITIES_TASKS_CONTRACT.md](../ACTIVITIES_TASKS_CONTRACT.md) |

---

## PRS-OD-017 — GEOGRAPHIC_PROSPECT_VIEW (Option B)

**Approved semantics:** Reuse Mapbox stack; real coordinates; geocoding with provenance; clustering; no fabricated coords; no mandatory heatmaps/territory optimization.

| | |
|-|-|
| **Dependencies** | [GEOGRAPHIC_VIEW_CONTRACT.md](../GEOGRAPHIC_VIEW_CONTRACT.md) |

---

## PRS-OD-018 — SHARED_INFRASTRUCTURE_EXISTING_MISTRAL (Modified Option B)

**Approved semantics:** Reuse NestJS, PostgreSQL, Redis, BullMQ, deployment, **existing** `LlmGatewayService` + `MistralLlmService` (`backend/src/modules/ai/`), secrets, limits — **no** new provider abstraction layer for PRS, **no** extra providers/fallback/microservice/DB/VPS/vector DB. Owner handles future provider change in separate backend workstream.

| | |
|-|-|
| **Verified paths** | `backend/src/config/ai.config.ts`; `backend/src/modules/ai/llm/llm-gateway.service.ts`; `backend/src/modules/ai/providers/mistral/mistral-llm.service.ts`; limits in `backend/src/modules/ai/limits/` |
| **Exclusions** | New modular AI Gateway for acquisition |

---

## PRS-OD-019 — FULL_EVIDENCE_BASED_CERTIFICATION (Option B)

**Approved semantics:** Cover all 23 negative P0 findings + positive + hypothesis + deferred verifications in appropriate phases; no fabricated PASS; no weakened CI.

| | |
|-|-|
| **Dependencies** | [FINDINGS_COVERAGE_MATRIX.md](../FINDINGS_COVERAGE_MATRIX.md) |

---

## PRS-OD-020 — GOVERNED_AUTONOMOUS_EXECUTION (Option B)

**Approved semantics:** Post-P2-admission Cursor Projects may implement/merge per recorded authorization; excludes scope expansion, provider replacement, new infra, legal approval, production without explicit gates. **P1/P2 doc PRs require Owner merge.**

---

## PRS-OD-PLAN-ADMIT — Master Implementation Plan admission (2026-12-12)

| | |
|-|-|
| **Status** | **APPROVED** — effective on merge of final admission documentation PR to `main` |
| **Immutable plan SHA** | `9922e0e080ebda006c666ab2e1dc199c8eff22b8` (normative digest `97525b7a987bff73abcfd4bd18d04a4022f905353ae5431d6ef25c5ddfdd9d25`) |
| **P2 merge SHA** | `a0c1a3c87d6ab2589b7be538f0f20c318720d64b` ([#2641](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2641)) |
| **Autonomous phases** | PRS-P3–P8 implementation/merge after all gates; P8 final Owner attestation separate; P9 separate admission |
| **Record** | [`plans/PRS_PLAN_ADMISSION_RECORD.md`](../plans/PRS_PLAN_ADMISSION_RECORD.md) |
| **Evidence** | [`evidence/P2_FINAL_OWNER_ADMISSION_EVIDENCE.md`](../evidence/P2_FINAL_OWNER_ADMISSION_EVIDENCE.md) |

---

## Owner parameter decisions (canonical — P1 consolidation 2026-12-11)

| ID | Option | Name | Status |
|----|--------|------|--------|
| PRS-OP-003 | **B** | INTENSIVE_DEEP_RESEARCH_EXISTING_PROSPECTS_ONLY | **APPROVED** |
| PRS-OP-004 | **B** | DEDICATED_CONFIGURABLE_PRS_BUDGET | **APPROVED** |
| PRS-OP-012 | **A** | MANUAL_COMPLIANCE | **APPROVED** |
| PRS-OP-016 | **C** | DEFERRED_PRODUCTION_DECISION | **APPROVED_DEFERRED_TO_P9** |

Detail: [OPEN_PARAMETERS_REGISTER.md](../OPEN_PARAMETERS_REGISTER.md) · [evidence/P1_OWNER_PARAMETER_CONSOLIDATION.md](../evidence/P1_OWNER_PARAMETER_CONSOLIDATION.md)

---

## Deferred verification (not decisions)

[DEFERRED_VERIFICATION_REGISTER.md](../evidence/DEFERRED_VERIFICATION_REGISTER.md) — PRS-DV-001 … PRS-DV-006.