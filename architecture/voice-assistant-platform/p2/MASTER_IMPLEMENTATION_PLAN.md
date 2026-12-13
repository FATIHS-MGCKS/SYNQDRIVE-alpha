# VAI Master Implementation Plan

| Field | Value |
|-------|-------|
| **Identifier** | `VAI-MASTER-IMPLEMENTATION-PLAN` |
| **Version** | `0.2.0-admission-candidate` |
| **Status** | **DRAFT_NON_ADMITTED** |
| **Workstream** | Voice AI & Telephony Infrastructure (VAI) |
| **Repository** | `FATIHS-MGCKS/SYNQDRIVE-alpha` |
| **Canonical path** | `architecture/voice-assistant-platform/` |
| **Initial regular add-on** | EUR **0.00** (ODC-VAI-002, COM-01 D+, COM-05 D) |
| **Production readiness** | **NO-GO** until phase **J** + Owner release admission |

## 1. Purpose and authority

This plan translates merged **P0 audit**, **P1 Owner-approved target architecture** (21/21 ODC), and **post-merge evidence gate reconciliation** into incrementally executable implementation phases. It is the sole normative implementation contract **after** Owner admission pins an immutable SHA via `VAI-OD-PLAN-ADMIT`.

Until admission:

- All engineering work remains **unauthorized** except plan preparation.
- No runtime, schema, CI workflow, or provider mutations under this operation.

**Owner semantic authority:** `decisions/DECISION_REGISTER.md`, `p1/OWNER_DECISION_COVERAGE_MATRIX.md`, `decisions/OWNER_REQUIREMENTS.md` (OR-VAI-CR-01..03). Option letters (F+, E, B++, …) are not sufficient without full normative text in those records.

## 2. Planning baseline (current `main`)

| Item | Value |
|------|-------|
| P0 merge | PR #2622 @ `27562507d` |
| P1 merge | PR #2640 @ `d27fa155` |
| Closeout merge | PR #2654 @ `be5ea486` |
| Components (P0 inventory) | **100** (96 existing + 4 missing) |
| Findings | **27** (P0:4, P1:8, P2:11, P3:4) |
| Authority collisions | **6** (COL-01..06) |
| Deferrals | **6** OPEN, **0** waived |
| Backend modules | `voice-assistant`, `voice-mcp-gateway`, `voice-call-orchestration`, `voice-billing`, `voice-protection`, `voice-webhook-ingestion`, `twilio` (+ communication voice adapters) |
| Prisma | 17 `Voice*` models + `TwilioWebhookEvent` |
| **Baseline delta** | No P0 inventory recount required on current `main`; discovery confirms modules/paths align with `IMPLEMENTATION_INVENTORY.md` (see `p2/COMPONENT_IMPLEMENTATION_COVERAGE.md`) |

## 3. Target outcomes (product)

1. **Organization self-service** — Communication Center-first activation (COM-07 B++), EUR 0 regular add-on, automated entitlement, resumable onboarding, no mandatory per-org Master activation (ODC-VAI-002 E).
2. **Master Voice Infrastructure Control Center** — API-first professional control plane (ODC-VAI-004 B+).
3. **Conditional F+ telephony** — One routing authority per number; EL-native direction with legacy migration; no dual processing (ODC-VAI-001).
4. **Canonical commercial stack** — Pricebook/Billing/Stripe SSOT; Voice Usage Ledger reconcile only (ODC-VAI-005 B, COM-*).
5. **Tool Gateway** — MCP with domain ports, caller verification, risk-based confirmation (ODC-VAI-007 B+).
6. **Security & protection** — Fail-closed, budgets, abuse prevention, kill switches (COM-13 C+).
7. **Nine UI locales** + multilingual voice where provider supports (ODC-VAI-008 B+).
8. **Certified production release** — DSRG-governed; DEFERRAL closure per lifecycle **E/F**.

## 4. Phase architecture (work packages A–J)

Phases are **stable identifiers** for admission and autonomous execution. Detail: [`PHASE_EXECUTION_MATRIX.md`](PHASE_EXECUTION_MATRIX.md). Graph: [`PHASE_DEPENDENCY_GRAPH.md`](PHASE_DEPENDENCY_GRAPH.md).

| Phase ID | Package | Objective summary |
|----------|---------|---------------------|
| **VAI-P2-PH-A** | Foundation & authority hardening | Entitlement, tenant isolation, audit, COL partial, Voice CI workflow |
| **VAI-P2-PH-B** | Provider infrastructure | Twilio/EL contracts, webhooks, provisioning guards, F+ routing design |
| **VAI-P2-PH-C** | Master Admin Control Center | Full IA, commercial/security/privacy surfaces, Test Center |
| **VAI-P2-PH-D** | Commercial & Billing | Pricebook integration, trial architecture, metering reconciliation |
| **VAI-P2-PH-E** | Communication Center & org self-service | B++ flows, onboarding wizard, activated org experience |
| **VAI-P2-PH-F** | MCP & business tools | Tool Gateway, Rental ports, read-first then certified writes |
| **VAI-P2-PH-G** | Security, privacy, protection | Abuse, budgets, retention, legal gates |
| **VAI-P2-PH-H** | Analytics, monitoring, operations | Financial analytics, provider health, reconciliation ops |
| **VAI-P2-PH-I** | Integration, migration, certification | Schema migration, provider transition, test/cert harness |
| **VAI-P2-PH-J** | Controlled production release | Flag sequencing, PSTN proof gates, DSRG release (no auto-deploy) |

**Totals:** **10** phases, **50** subphases (`VAI-P2-PH-{A-J}-{01-05}`).

## 5. Evidence and lifecycle gates (A–F)

Controlling doc: [`EVIDENCE_GATE_AND_AUTHORIZATION_MATRIX.md`](EVIDENCE_GATE_AND_AUTHORIZATION_MATRIX.md) aligned with [`p1/EVIDENCE_GATE_RECONCILIATION.md`](../p1/EVIDENCE_GATE_RECONCILIATION.md).

- **A** — This plan preparation (complete when admitted SHA pinned).
- **B** — `VAI-OD-PLAN-ADMIT` (not granted in preparation operation).
- **C** — Per-phase implementation admission (inherits plan admission).
- **D** — Migration readiness (DEFERRAL-02 hard).
- **E** — Provider/PSTN certification (DEFERRAL-03/04).
- **F** — Production activation (DEFERRAL-01..04; **DEFERRAL-05** if paid launch).
- **Paid commercial implementation (lifecycle C):** **DEFERRAL-05** closes **before D-05 admission** (not deferred to **F** alone).
- **Master Voice redesign (lifecycle C):** **DEFERRAL-06 baseline** closes **before C-01..C-02,C-04** implementation; **C-05** holds target UX acceptance.
- **Voice CI:** Plan admission does not require **A-05**; P2B.5 remains authoritative until Voice workflow is live.

Planning does **not** require deferral closure. Implementation phases cite **hard gates** in the execution matrix.

## 6. Cross-workstream rules

- **Billing/Pricebook** owns SKUs, Stripe sync, tax/currency (COM-10). VAI consumes via contracts only (VAI-DEP-01).
- **Communication Center** owns thread UX; Voice owns runtime + projection (COL-01, X-02).
- **Rental** owns booking/customer writes; Core voice uses ports (COL-06, VAI-DEP-03).
- **MOI** governs merge/CI; VAI does not invent parallel orchestration ([`AUTONOMOUS_EXECUTION_CONTRACT.md`](AUTONOMOUS_EXECUTION_CONTRACT.md)).
- **Core must not** depend on Rental business services; composition-root port wiring permitted.

Full matrix: [`CROSS_WORKSTREAM_DEPENDENCY_MATRIX.md`](CROSS_WORKSTREAM_DEPENDENCY_MATRIX.md).

## 7. Autonomous execution (inactive until admission)

Post-`VAI-OD-PLAN-ADMIT`, Cursor Projects Coordinator may execute phases classified **AUTONOMOUS** or **AUTONOMOUS_WITH_HARD_GATES** per [`AUTONOMOUS_EXECUTION_CONTRACT.md`](AUTONOMOUS_EXECUTION_CONTRACT.md). Owner-reserved: production access, live provider mutation, PSTN, paid Stripe changes, production migration, deploy, gate waivers, plan amendment.

## 8. Testing and certification strategy

[`TEST_AND_CERTIFICATION_MATRIX.md`](TEST_AND_CERTIFICATION_MATRIX.md) maps categories to phases. Plan mandates:

- Dedicated **Voice path CI** workflow (addresses VAI-F-P1-004) in phase **A-05** implementation.
- P2B.5 remains platform gate; Voice-specific cert added without weakening existing jobs.
- Mock tests ≠ live provider proof; staging/sandbox **E** gates before **F**.

## 9. Migration and release

[`MIGRATION_AND_ROLLBACK_PLAN.md`](MIGRATION_AND_ROLLBACK_PLAN.md) — COL-03 webhook audit consolidation, COL-04 provider adapter retirement, per-number routing migration (F+), billing compatibility. Production migration **Owner-authorized** only.

Phase **J** defines release checklist; **merge ≠ deploy**.

## 10. Traceability contract

| Coverage | Target |
|----------|--------|
| Owner decisions | 21/21 → [`OWNER_DECISION_IMPLEMENTATION_COVERAGE.md`](OWNER_DECISION_IMPLEMENTATION_COVERAGE.md) |
| Components | 100/100 → [`COMPONENT_IMPLEMENTATION_COVERAGE.md`](COMPONENT_IMPLEMENTATION_COVERAGE.md) |
| Findings | 27/27 → [`FINDINGS_REMEDIATION_PLAN.md`](FINDINGS_REMEDIATION_PLAN.md) |
| Collisions | 6/6 → [`AUTHORITY_COLLISION_RESOLUTION_PLAN.md`](AUTHORITY_COLLISION_RESOLUTION_PLAN.md) |
| Commercial reqs | 3/3 (OR-VAI-CR-01..03) → commercial plan |
| Deferrals | 6/6 → evidence matrix |

## 11. Admission package

[`OWNER_ADMISSION_READINESS_PACKAGE.md`](OWNER_ADMISSION_READINESS_PACKAGE.md) lists digest method (SHA-256 of concatenated normative `p2/*.md` excluding review/cert), phase inventory, and remaining Owner authorizations (`VAI-OD-PSTN-CANARY`, RO-VAI-01..05 execution).

## 12. Assumptions and reserved decisions

| Assumption | Mitigation |
|------------|------------|
| Production flag baseline unknown | RO-VAI-01 before flag-dependent **C** phases |
| Provider inventory unknown | RO-VAI-03 before topology **B/E** |
| Stripe mapping unknown | RO-VAI-04 before paid **D** |
| Media Streams capability | VAI-F-P2-004 remains **Owner-reserved** unless ODC-001 amended |
| Numeric limits (minutes, retention days) | **Not approved** — Pricebook parameters only post-Owner |

## 13. Document change control

While **DRAFT_NON_ADMITTED**, changes occur on plan-preparation branches with exact-head CI. After admission, changes require **plan amendment** Owner decision and new pinned SHA; phase identifiers are **immutable**.