# MOI — Owner decision register (binding)

| Field | Value |
|-------|-------|
| **Consolidation operation** | `SYNQDRIVE_MOI_P0_OWNER_DECISION_CONSOLIDATION_AND_FINAL_CERTIFICATION` |
| **Consolidation date** | 2026-12-11 (UTC) |
| **Owner decisions approved** | **15 / 15** (`MOI-OD-001` … `MOI-OD-015`) |
| **Implementation authorized** | **NO** (planning/admission model only where explicitly stated) |
| **Additional budget** | **EUR 0** (one-time and monthly) |
| **Historical P0 agent recommendations** | Preserved in [§ Historical P0 recommendations](#historical-p0-recommendations-not-authoritative) — **superseded** by Owner-approved modified options below |

**Authority:** Owner-approved rows in this register are **binding target requirements** for MOI-P1 (feasibility) and MOI-P2 (master plan admission). They do **not** authorize implementation, GitHub App installation, ruleset mutation, workflow changes, MOI runtime activation, or autonomous merge of documentation PRs.

**Coverage matrix:** [`evidence/MOI_P0_OWNER_DECISION_COVERAGE_MATRIX.md`](../evidence/MOI_P0_OWNER_DECISION_COVERAGE_MATRIX.md)

---

## MOI-OD-001 — Central Merge Authority

| Field | Value |
|-------|-------|
| **P0 options offered** | (A) Coordinator-only behavioral (B) Repo controller (C) Hybrid |
| **P0 recommendation** | (B) with governance allowlist |
| **Owner selected** | **(C+)** modified |
| **STATUS** | **APPROVED** (modified) |
| **Findings / RC** | RC-2 (no technical merge exclusivity); incident concurrent `cursor[bot]` merges |
| **Dependencies** | MOI-OD-002, MOI-OD-004, MOI-OD-013, MOI-OD-008 |
| **P1 feasibility** | Demonstrate **technical exclusivity** — not assumed |
| **Implementation boundary** | **Denied** until MOI-P2 admitted plan + Owner administrative steps |

**Binding Owner requirements**

- One centralized, **technically enforced** merge authority for **all** autonomous workstream PRs **and** Owner-required PRs.
- Preserve explicit Owner approval requirements where governance/plan requires Owner merge or authorization.
- **No direct competing merges** outside central coordination during **MOI Normal Mode**.
- Persistent, fair merge admission; **Fail-Closed** default.
- Preserve all mandatory CI, independent review, security, and deployment gates (no weakening).
- **Separate** Owner approval authority from technical merge execution.
- Reconcile with **Legacy Fallback Mode** (MOI-OD-013): only one active merge authority at a time.
- Technical exclusivity must be **demonstrated** in P1/P8 — not assumed from design docs.

---

## MOI-OD-002 — Repository-native Merge Controller

| Field | Value |
|-------|-------|
| **P0 options** | (A) Native GitHub Merge Queue first (B) Repo-native controller (C) External |
| **P0 recommendation** | (B) |
| **Owner selected** | **(B+)** modified |
| **STATUS** | **APPROVED** (modified) |

**Binding Owner requirements**

- Retain existing repository ownership and structure; **no repository migration**.
- **No additional paid subscriptions, VPS, or paid services.**
- Implement repository-native merge controller only in a **later Owner-admitted phase** (MOI-P2+).
- **Technically demonstrate** exclusive merge authority on existing GitHub tariff.
- **Modular architecture** allowing future native GitHub Merge Queue migration **if separately approved** — not default path.
- **Fail-Closed** if exclusive merge authority cannot be securely enforced with available **free** resources → **Legacy Fallback** (MOI-OD-013), not gate weakening.

---

## MOI-OD-003 — Dual Attestation and Integration SHA Integrity

| Field | Value |
|-------|-------|
| **P0 options** | (A) PR HEAD only (B) Integration SHA only (C) Dual attestation |
| **P0 recommendation** | (C) |
| **Owner selected** | **(C+)** modified |
| **STATUS** | **APPROVED** (modified) |
| **Dependencies** | MOI-OD-004, MOI-OD-015, Coordinator §8 |

**Binding Owner requirements**

- Require **dual** PR-HEAD and integration-SHA certification.
- Technically validated evidence reuse; binding **Selective Recertification Matrix** (MOI-OD-015).
- Exclusive final integration window; SHA integrity end-to-end.
- Independent review renewal after material changes.
- Mandatory certification of the **actual integration candidate** before merge execution.
- Demonstrate equivalence between certified integration content and **actual merged content** (MOI-C16).
- Invalidate stale or materially affected evidence; preserve required CI checks on applicable SHAs.
- **No** invented equivalence, unauthorized evidence reuse, or skipped mandatory gates.
- Production deployment certification unchanged (DSRG); **Fail-Closed**.

---

## MOI-OD-004 — Autonomous Merge Execution

| Field | Value |
|-------|-------|
| **P0 options** | (A) Queue only / Owner merges (B) Controller merge when authorized (C) Squash-only |
| **P0 recommendation** | (B) fail-closed |
| **Owner selected** | **(B+)** modified |
| **STATUS** | **APPROVED** (modified) |

**Binding Owner requirements**

- Autonomous merge **only** through central merge authority in **MOI Normal Mode**, within **explicitly Owner-admitted** implementation plans only.
- Machine-verifiable authorization; complete merge audit trail.
- Mandatory CI, review, security, integration gates; automatic recovery and authorized phase continuation where admitted.
- **Default Deny**; no self-authorization; no governance amendment without Owner approval; no direct competing merges in Normal Mode.
- Merge strategy conforms to repository rules and MOI-OD-003.
- **No** production deployment authority from merge execution.
- Legacy autonomous execution permitted **only** in verified **Legacy Fallback Mode** (MOI-OD-013).
- **Fail-Closed.**

---

## MOI-OD-005 — Smart Branch Synchronization

| Field | Value |
|-------|-------|
| **P0 options** | (A) Enable `allow_update_branch` (B) Keep false / agent rebase |
| **P0 recommendation** | (A) optional |
| **Owner selected** | **(A+)** modified |
| **STATUS** | **APPROVED** (modified) |

**Binding Owner requirements**

- Enable `allow_update_branch` **only after** formal implementation admission and **Owner-authorized** administrative change — **not in P0**.
- Centrally coordinated, need-based branch synchronization; **HEAD Freeze** during final certification.
- Expected-HEAD protection; autonomous in-scope conflict resolution where admitted.
- History integrity; CI efficiency; avoid unnecessary rebases; prevent competing merge-related branch updates.
- **No** uncontrolled force-pushes; **no** mandatory gate weakening; **Fail-Closed.**
- **Not** an automatic conflict-prevention mechanism (RC-1 still requires ledger architecture MOI-OD-006).

---

## MOI-OD-006 — Canonical Event-based Progress Ledger

| Field | Value |
|-------|-------|
| **P0 options** | (A) Monolithic (B) Event fragments + generated view (C) Branch-per-workstream ledger PRs |
| **P0 recommendation** | (B) |
| **Owner selected** | **(B+)** modified |
| **STATUS** | **APPROVED** (modified) |
| **Findings / RC** | RC-1 |

**Binding Owner requirements**

- One canonical **event-based** Progress Ledger authority.
- Separate workstream write scopes; immutable append-only **event fragments**; unique event IDs.
- Deterministically generated central `PROGRESS_LEDGER.md`; historical integrity; duplicate protection; idempotency; complete audit trail; backward compatibility.
- Mandatory CI validation of ledger artifacts.
- **Normal Mode:** canonical ledger view generated **only** through central merge authority as part of certified integration candidate — **no** concurrent manual edits to generated view.
- **Legacy Fallback Mode:** safe ledger operation without central generator (contract **explicitly resolved in P1** — P1 blocker **MOI-P1-BLK-LEDGER-MODE** until specified).
- No competing architecture authority; no lost historical entries; **Fail-Closed.**
- **Do not** silently reintroduce monolithic tail conflict hotspot.

---

## MOI-OD-007 — Technical Liveness, Recovery and Health Watchdog

| Field | Value |
|-------|-------|
| **P0 options** | (A) Detect/notify (B) Detect + recovery PRs (C) Auto-rebase |
| **P0 recommendation** | (A) then (B) with controller |
| **Owner selected** | **(B+)** modified |
| **STATUS** | **APPROVED** (modified) |

**Binding Owner requirements**

- Independent repository-wide monitoring: event-driven + configurable periodic reconciliation.
- Detect stalls, dependency deadlocks, mergeability, CI health, queue/lease health.
- Centrally coordinated recovery; technically demonstrated autonomous resumption **where supported**; bounded retries/backoff; idempotency; resource efficiency; full audit trail.
- Owner escalation only when genuinely necessary.
- **No** direct watchdog merges; **no** uncoordinated rebases; **no** permission expansion; **no** fabricated Cursor wake-up; **no** additional paid infrastructure; **Fail-Closed.**
- Distinguish: detection → notification → recovery request → actual recovery → verified agent resumption.

---

## MOI-OD-008 — Dedicated GitHub App and Zero Additional Cost Policy

| Field | Value |
|-------|-------|
| **P0 options** | (A) Dedicated MOI App (B) Reuse Cursor App (C) GITHUB_TOKEN only |
| **P0 recommendation** | (A) |
| **Owner selected** | **(A++)** modified |
| **STATUS** | **APPROVED** (modified) |

**Binding Owner requirements — App**

- Dedicated **free** SYNQDRIVE MOI GitHub App: least privilege; repo isolation (**SYNQDRIVE-alpha only**); short-lived installation tokens; protected credentials; key rotation; execution isolation; separation of duties; complete audit trail; emergency revocation; technically enforced exclusive merge authority (when active).
- **No** blanket bypass; **no** weakening mandatory gates; **no** administrative self-authorization; **no** execution of untrusted PR code with privileged credentials.
- Technically validated final permission matrix before activation.

**Binding — Zero Additional Cost Policy (global)**

| Policy | Value |
|--------|-------|
| `ADDITIONAL_MONTHLY_BUDGET_EUR` | **0** |
| `ADDITIONAL_ONE_TIME_BUDGET_EUR` | **0** |
| Paid service admission | **DENIED** |
| Automatic paid upgrade | **DENIED** |
| Additional VPS / paid runners / subscriptions / paid APIs | **DENIED** |
| `EXISTING_INFRASTRUCTURE_ONLY` | **YES** |

- Verify billing, free-resource availability, and enforcement **before** activation.
- Existing paid subscriptions usable only within existing entitlement **without incremental charges**.
- **Fail-Closed** on cost risk or unavailable secure zero-cost implementation.

**P1 feasibility:** **MOI-P1-BLK-COST** if secure zero-cost exclusive merge cannot be demonstrated.

---

## MOI-OD-009 — Branch Protection and Ruleset Authority

| Field | Value |
|-------|-------|
| **P0 options** | (A) Owner export audit (B) Agent admin read |
| **P0 recommendation** | (A) |
| **Owner selected** | **(A+)** modified |
| **STATUS** | **APPROVED** (modified) |

**Binding Owner requirements**

- Complete Owner-authorized branch protection and ruleset audit **without** additional administrative agent permissions.
- Require: exclusive merge authority alignment; mandatory CI and independent review gates; Owner authorization; repository integrity; ruleset drift detection; configuration audit; emergency recovery; default deny; **positive and negative enforcement tests**.
- **No** blanket bypass; **no** weakening protections; **no** additional costs; **Fail-Closed** if technical enforcement unavailable.
- Record existing **API visibility gap** (classic protection **403** on integration token).
- **Owner-provided ruleset/branch-protection export** is a **required** P1/admission prerequisite where agent access is insufficient.
- **Do not** request permission expansion for agents.

---

## MOI-OD-010 — Concurrent Workstream Capacity

| Field | Value |
|-------|-------|
| **P0 options** | (A) ≤5 (B) 5–10 (C) >10 |
| **P0 recommendation** | (B) |
| **Owner selected** | **(B+)** modified |
| **STATUS** | **APPROVED** (modified) |

**Binding Owner requirements**

- Design and certify for **≥10** concurrent workstreams; no artificial architecture ceiling.
- Dynamic resource management; backpressure; fair scheduling; starvation prevention; dependency awareness; deadlock detection; controlled prioritization; persistent merge queue; **maximum one exclusive final integration** at a time; graceful degradation.
- Mandatory load, contention, and recovery testing in MOI-P8.
- **Existing free resources only**; **no** paid capacity expansion.
- Measure actual Cursor and runner capacity — **do not assume**.
- Ten-workstream target **does not** authorize additional paid execution capacity; **Fail-Closed.**

**Approved amendment (current effective mechanism for queue semantics)**

| Amendment | Status |
|-----------|--------|
| [MOI-AMD-001](MOI_AMD_001_QUEUE_AND_INTENT.md) | **APPROVED** (A+ modified, 2026-12-12) |

**Current effective requirement:** persistent **merge intent** records + native Actions `queue: max` serialization + fairness/overflow reconciliation per MOI-AMD-001. Original “persistent merge queue” language is satisfied by this amended mechanism — **not** by a custom FIFO execution engine.

---

## MOI-OD-011 — Coordinator Governance V1.1 and V1.2 Integration

| Field | Value |
|-------|-------|
| **P0 options** | (A) Merge #2617 before MOI-P1 (B) Fold into MOI (C) Hold V1.1 |
| **P0 recommendation** | (A) |
| **Owner selected** | **(A+)** modified |
| **STATUS** | **APPROVED** (modified) |

**Binding Owner requirements**

- Activate Coordinator Governance **V1.1** through **PR #2617** only after complete certification and **Owner merge approval** — **not** in this MOI P0 operation.
- **Current verified status (2026-12-11):** Coordinator **V1.1 ACTIVE** on `main` — amendment merge [#2617](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2617) @ `dbe573fb31bca03c701ed3fd53205ac3270a551f`; activation closeout [#2627](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2627) @ `f223169f51c83190b63f477a1cffa677314f796b`; evidence [`CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_1_ACTIVATION_CLOSEOUT_2026-12-11.md`](../../platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_1_ACTIVATION_CLOSEOUT_2026-12-11.md). **MOI V1.2** remains **proposed only** (not activated in P0).
- Subsequently introduce additive **Governance V1.2** for binding integration of **technically certified** MOI infrastructure — **V1.2 PROPOSED only**; **do not activate in P0**.
- Preserve authority boundaries: `AGENTS.md`, `CURSOR_PROJECTS_COORDINATOR.md`, canonical MOI architecture, GitHub Rulesets, DSRG, Owner authorization.
- Controlled migration of existing/future workstreams; preserve admitted plan SHAs, Owner Decisions, progress, valid certification evidence, security boundaries.
- No competing governance authorities; no mandatory gate weakening; no unprotected transition state; no additional costs; **Fail-Closed.**

---

## MOI-OD-012 — Master Implementation Plan and Autonomous Execution

| Field | Value |
|-------|-------|
| **P0 options** | (A) Owner-approved master plan before implementation (B) Ad-hoc |
| **P0 recommendation** | (A) |
| **Owner selected** | **(A+)** modified |
| **STATUS** | **APPROVED** (modified) |

**Binding Owner requirements**

- Complete **Owner-approved MOI Master Implementation Plan** required **before** implementation (MOI-P2 admission).
- 100% Owner Decision coverage; 100% P0 findings coverage; immutable plan admission; autonomous phased Cursor Projects execution when admitted; subagent coordination; independent technical, security, governance reviews; mandatory exact-HEAD and integration certification; controlled migration; complete operational closeout.
- No repetitive approvals for already authorized phases **within admitted plan**.
- Administrative GitHub changes, GitHub App installation, governance activation, technical merge authority activation remain **Owner-required** per step.
- No additional costs; no governance weakening; no production deployment.
- **This decision approves the planning/admission model only** — **no** plan exists or is admitted yet (`MOI-P2_MASTER_PLAN_ADMITTED=NO`).

---

## MOI-OD-013 — Normal Mode and Legacy Fallback

| Field | Value |
|-------|-------|
| **P0 options** | (A) Kill switch to Owner-only (B) Freeze main |
| **P0 recommendation** | (A) documented |
| **Owner selected** | **(A++)** modified |
| **STATUS** | **APPROVED** (modified) |

**Binding Owner requirements — dual-mode**

**MODE 1 — MOI_NORMAL_MODE:** Central merge authority; persistent merge queue; coordinated integration; watchdog; technical enforcement.

**MODE 2 — LEGACY_FALLBACK_MODE:** Controlled MOI deactivation; restoration of **previous autonomous Cursor Projects execution model**; coordinators may autonomously merge per applicable admitted plans and **active** Coordinator Governance; Owner-required PRs remain Owner-required; mandatory CI/review/security/deploy boundaries remain binding.

**Mandatory**

- Business continuity; feature toggle; Owner kill switch; safe mode transition; queue preservation; ledger compatibility; automatic recovery; complete audit trail; mandatory recertification before MOI reactivation; no lost workstream progress or valid certification evidence.
- **No two simultaneously active merge authorities.**
- Fallback includes **technically safe** restoration of merge permissions/rulesets — not only stopping controller process.
- Reconcile pending controller requests against actual GitHub state before reactivation.
- **Do not** automatically weaken repository protections or authorize uncontrolled admin mutations; **no** additional costs; **Fail-Closed** on unsafe transitions.

---

## MOI-OD-014 — Existing Infrastructure Only

| Field | Value |
|-------|-------|
| **P0 options** | (A) Never external (B) If B fails (C) Owner VPS |
| **P0 recommendation** | (A) |
| **Owner selected** | **(A+)** modified |
| **STATUS** | **APPROVED** (modified) |

**Binding Owner requirements**

- Use exclusively existing and **free** repository and GitHub infrastructure; repository-native architecture; deterministic rule-based automation; resource efficiency; production isolation.
- **Prohibited:** external orchestration services, additional DB services, additional VPS, paid runners, additional AI subscriptions, additional paid APIs, SYNQDRIVE production servers for MOI runtime.
- Demonstrate technical feasibility and **zero incremental cost** in P1.
- If secure implementation unavailable → **Legacy Fallback** (MOI-OD-013), not security weakening.

---

## MOI-OD-015 — CI Efficiency and Resource Governance

| Field | Value |
|-------|-------|
| **P0 options** | (A) No change (B) Path filters + batching (C) Self-hosted runners |
| **P0 recommendation** | (B) |
| **Owner selected** | **(B+)** modified |
| **STATUS** | **APPROVED** (modified) |

**Binding Owner requirements**

- Centralized CI efficiency and resource governance: dependency impact analysis; binding Selective Recertification Matrix; technically validated evidence reuse; HEAD freeze; duplicate detection; secure dependency caching; smart cancellation **only** for demonstrably superseded CI runs; resource scheduling; backpressure; CI telemetry; cost guard; evidence-backed baseline; measurable reduction of **avoidable** CI executions.
- **Never** classify mandatory checks optional to save time; **never** cancel still-required certification runs.
- No weakening/bypass of mandatory CI, review, security, deploy gates; no additional costs; no paid runners/infrastructure; **Fail-Closed.**
- **P0 observation:** 143 (#2615) and 38 (#2617) branch workflow runs are **branch-level totals**, not proven redundant waste — establish measurable baseline in P1/P8.

---

## Historical P0 recommendations (not authoritative)

The table in the first P0 draft (pending options + agent recommendations) is **frozen** in git history @ `dfeb8a3d9…` parent commits. Owner **modified options** above supersede all P0 recommendations. Do not treat P0 `STATUS=PENDING` text as current.

---

## Cross-reference

| Document | Role |
|----------|------|
| [`evidence/MOI_P0_CROSS_DECISION_CONSISTENCY_REVIEW.md`](../evidence/MOI_P0_CROSS_DECISION_CONSISTENCY_REVIEW.md) | C01–C20 reconciliation |
| [`evidence/MOI_P1_FEASIBILITY_INPUT_REQUIREMENTS.md`](../evidence/MOI_P1_FEASIBILITY_INPUT_REQUIREMENTS.md) | P1 inputs and open blockers |
| [`MOI_AMD_001_QUEUE_AND_INTENT.md`](MOI_AMD_001_QUEUE_AND_INTENT.md) | Approved amendment MOI-OD-010 |
| [`../p1r/MOI_LITE_HYBRID_TARGET_ARCHITECTURE.md`](../p1r/MOI_LITE_HYBRID_TARGET_ARCHITECTURE.md) | Owner-approved Lite Hybrid target |
| [`../evidence/MOI_OWNER_EVIDENCE_O01_RULESET_2026-12-12.md`](../evidence/MOI_OWNER_EVIDENCE_O01_RULESET_2026-12-12.md) | O-01 ruleset evidence |
| [`../evidence/MOI_OWNER_EVIDENCE_O02_BILLING_2026-12-12.md`](../evidence/MOI_OWNER_EVIDENCE_O02_BILLING_2026-12-12.md) | O-02 billing evidence |
| [`evidence/MOI_CANDIDATE_IMPLEMENTATION_PHASES.md`](../evidence/MOI_CANDIDATE_IMPLEMENTATION_PHASES.md) | MOI-P0…P10 candidate structure |