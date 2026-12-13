# Voice Assistant Platform — decision register (P0)

Append-only. P0 records **existing** binding decisions, **P0 Owner administrative decisions**, and **P1 Owner Decision candidates**.

## P0 Owner decisions (administrative)

| ID | Status | Scope | Verbatim / reference |
|----|--------|-------|----------------------|
| **VAI-OD-P0-DEFERRAL-01** | **APPROVED** | Controlled evidence deferral for P0 administrative closeout only — **not** production certification, finding closure, or implementation authorization | Owner 2026-12-12: „Ich genehmige Option A: kontrollierte Evidence Deferral für VAI P0. Alle Nachweispflichten und das Produktions-NO-GO bleiben bestehen.“ Evidence: [`evidence/VAI_P0_OWNER_ADMISSION_2026-12-12.md`](../evidence/VAI_P0_OWNER_ADMISSION_2026-12-12.md); register: [`evidence/EVIDENCE_DEFERRAL_REGISTER.md`](../evidence/EVIDENCE_DEFERRAL_REGISTER.md) |

**Does not approve:** any `ODC-VAI-001..008` or `ODC-VAI-COM-01..13` candidate; provider topology; production activation; Stripe/provider mutations; merge or deploy.

## Recorded historical decisions (repository)

| ID | Status | Summary | Authority |
|----|--------|---------|-----------|
| OD-VAI-ADR-0B | **BINDING (architecture)** | Native ElevenLabs–Twilio path, MCP gateway, subaccounts, webhook ingestion — gated by flags | `VOICE_AI_PRODUCTION_ARCHITECTURE_ADR_2026-07-17.md` |
| OD-VAI-CC-C13 | **BINDING (UI)** | Org conversations canonical in Communication Center; legacy `ai-voice-assistant` redirected | `COMMUNICATION_CENTER_C7/C8/C9` implementations |
| OD-VAI-CORE-OWNER | **BINDING (domain)** | Voice Assistant Platform = **Core** (2026-11-19) | POST_P6 boundary owner classification |
| OD-VAI-BOOKING-PORT | **IMPLEMENTED** | MCP booking reads via `VOICE_BOOKING_READ_PORT`, not `BookingsService` in Core | POST-P6-BOUNDARY-PR3 |

## P2 Owner decisions (plan admission)

| ID | Status | Scope | Verbatim / reference |
|----|--------|-------|----------------------|
| **VAI-OD-PLAN-ADMIT** | **APPROVED_RECORDED_PENDING_MERGE** | Immutable **VAI Master Implementation Plan** `0.2.0-admission-candidate`; autonomous execution of **45** subphases **A–I** per matrix; phase **J** excluded | Owner 2026-12-13: explicit `VAI-OD-PLAN-ADMIT` approval in Cursor OPERATION block; pins SHA `9128bb04…` / digest `28cf471a…`; evidence: [`evidence/VAI_OD_PLAN_ADMIT_2026-12-13.md`](../evidence/VAI_OD_PLAN_ADMIT_2026-12-13.md) |

**Does not authorize until merged and verified:** implementation start; production; live provider; billable ops; Stripe LIVE; phase **J**; deferral waiver; gate waiver.

**Effective:** `IMPLEMENTATION_EFFECTIVE_AUTHORIZATION=NO_UNTIL_MERGED_ADMISSION_VERIFIED` · **PRODUCTION_READINESS=NO_GO**

---

## P1 Owner decisions (consolidated 2026-12-12)

**Evidence:** [`../evidence/P1_OWNER_DECISION_CONSOLIDATION.md`](../evidence/P1_OWNER_DECISION_CONSOLIDATION.md) · **Coverage:** [`../p1/OWNER_DECISION_COVERAGE_MATRIX.md`](../p1/OWNER_DECISION_COVERAGE_MATRIX.md) · **Historical draft recs:** [`P1_HISTORICAL_RECOMMENDATIONS.md`](P1_HISTORICAL_RECOMMENDATIONS.md)

| ID | Status | Approved option | Notes |
|----|--------|-----------------|-------|
| ODC-VAI-001 | **APPROVED_CONDITIONAL** | **F+** Controlled Hybrid | EL-native preferred long-term when evidenced; DEFERRAL-03/04 open; binding **topology activation** not waived |
| ODC-VAI-002 | **APPROVED** | **E** Automated Self-Service | EUR **0.00** initial regular add-on; no routine per-org Master activation; production NO-GO unchanged |
| ODC-VAI-003 | **APPROVED** | **C** Addon + RBAC | `addon.voice_agent` server-side; trial ≠ paid writes |
| ODC-VAI-004 | **APPROVED** | **B+** Control Center | Full Master IA; DEFERRAL-06 for visual sign-off |
| ODC-VAI-005 | **APPROVED** | **B** Canonical financial authority | Pricebook/Billing/Stripe; Voice Usage Ledger reconcile |
| ODC-VAI-006 | **APPROVED** | **C+** Privacy/retention | Recording default off; legal review for parameters |
| ODC-VAI-007 | **APPROVED** | **B+** Business tools | Tool Gateway; production writes only after certification |
| ODC-VAI-008 | **APPROVED** | **B+** i18n + multilingual voice | 9 locales; dynamic provider capability discovery |
| ODC-VAI-COM-01 | **APPROVED** | **D+** | Regular free add-on **and** configurable trial model |
| ODC-VAI-COM-02 | **APPROVED** | **D** | Auto trial eligibility |
| ODC-VAI-COM-03 | **APPROVED** | **C+** | Pricebook-only parameters; **no approved numeric limits** |
| ODC-VAI-COM-04 | **APPROVED** | **C+** | Comprehensive provider budgets |
| ODC-VAI-COM-05 | **APPROVED** | **D** | Flexible packages; initial EUR **0.00** |
| ODC-VAI-COM-06 | **APPROVED** | **D** | Configurable number pricing |
| ODC-VAI-COM-07 | **APPROVED** | **B++** | Communication Center first; canonical billing dialog |
| ODC-VAI-COM-08 | **APPROVED** | **D** | Suspension/reactivation policies |
| ODC-VAI-COM-09 | **APPROVED** | **D** | Precise metering rules |
| ODC-VAI-COM-10 | **APPROVED** | **C** | Canonical currency/tax/Stripe |
| ODC-VAI-COM-11 | **APPROVED** | **C+** | Integrated commercial control (dual entry) |
| ODC-VAI-COM-12 | **APPROVED** | **C+** | Financial analytics center |
| ODC-VAI-COM-13 | **APPROVED** | **C+** | Security & Protection Center |

**Approved in P1 consolidation:** **21** unconditional + conditional directions; **0** pending selection. **Does not authorize:** implementation, merge, deploy, P2, provider/production access, waiver of deferrals.

---

## P1 Owner Decision candidates (historical — pre-consolidation)

**SUPERSEDED 2026-12-12** — authoritative status is § **P1 Owner decisions (consolidated)** above.

| Candidate ID | Topic | Why Owner |
|--------------|-------|-----------|
| ODC-VAI-001 | **Target telephony topology** | Competing paths: EL native Twilio import vs SynqDrive TwiML bridge vs future Media Streams — cost, isolation, failover differ |
| ODC-VAI-002 | **Production activation gate** | When to arm `VOICE_*` flags on production; single-org canary vs master switch |
| ODC-VAI-003 | **Entitlement model** | Wire `addon.voice_agent` at HTTP boundary vs RBAC-only (`RequireVoiceAssistantPermission`) |
| ODC-VAI-004 | **Master Admin product shape** | Enterprise Voice Infrastructure Control Center vs current ops/debug tables |
| ODC-VAI-005 | **Billing reconciliation** | Stripe subscription vs `voice-billing` minute ledger authority for commercial truth |
| ODC-VAI-006 | **Recording/transcript retention** | GDPR consent, retention periods, Communication Center vs native `VoiceConversation` |
| ODC-VAI-007 | **Write-tool policy** | MCP controlled writes + human approval vs read-only gateway for initial production |
| ODC-VAI-008 | **i18n policy for Master control plane** | German-only hardcoded UI vs 9-locale `master.voice.*` packs |

### Commercial ODC expansion (historical snapshot — parameters **unapproved**)

**SUPERSEDED 2026-12-12** — Owner chose options in consolidated §; numeric parameters still unapproved.

Owner requirements **OR-VAI-CR-01..03** confirmed — see `OWNER_REQUIREMENTS.md`. (Historical: each row needed P1 Owner choice.)

| Candidate ID | Topic |
|--------------|-------|
| ODC-VAI-COM-01 | Free trial vs free test allowance (scoped test calls / minutes) |
| ODC-VAI-COM-02 | Trial eligibility (plan tier, Master allowlist) |
| ODC-VAI-COM-03 | Trial duration and included minutes |
| ODC-VAI-COM-04 | Trial spending limits (provider cost caps) |
| ODC-VAI-COM-05 | Fixed-price add-on vs usage-based overage |
| ODC-VAI-COM-06 | Number recurring charges pass-through |
| ODC-VAI-COM-07 | Subscription activation and trial-to-paid conversion |
| ODC-VAI-COM-08 | Suspension after limits / non-payment |
| ODC-VAI-COM-09 | Usage reconciliation (failed/abandoned/transfer calls) |
| ODC-VAI-COM-10 | Currency, tax, Stripe Pricebook wiring (**canonical Billing authority**) |
| ODC-VAI-COM-11 | Master Admin configurable Voice add-on pricing UI (OR-VAI-CR-03) |
| ODC-VAI-COM-12 | Cost/margin visibility for Master Admin |
| ODC-VAI-COM-13 | Abuse prevention on free test (concurrent calls, destination policy) |

**Recommendation (coordinator, not Owner approval):** Implement commercial gates through existing **Billing & Pricebook** + `voice-billing` ledger; free test via **protection limits** + explicit trial SKU — not unlimited provider spend.

## P1 decision packages

Consolidated Owner register + German context + **historical** draft options: [`../p1/OWNER_DECISION_PACKAGE.md`](../p1/OWNER_DECISION_PACKAGE.md). Draft coordinator recommendations: [`P1_HISTORICAL_RECOMMENDATIONS.md`](P1_HISTORICAL_RECOMMENDATIONS.md).