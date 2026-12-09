# HM Master Implementation Plan — independent technical review

| Field | Value |
|-------|-------|
| **Reviewer role** | Independent technical plan reviewer (did **not** author master plan preparation or plan body) |
| **Reviewed plan content commit** | `0e1ac297ce16568e8aff7be288c08ccf3132f671` |
| **Reviewed plan SHA-256** | `483550f08b1abb253561c7b40d8c38ce9dad0262cbc930748b5c7e9087c185b7` |
| **Plan path** | `architecture/high-mobility/plans/HM_MASTER_IMPLEMENTATION_PLAN.md` |
| **Content pin reference** | [`HM_MASTER_PLAN_CONTENT_PIN.md`](HM_MASTER_PLAN_CONTENT_PIN.md) |
| **Review branch** | `cursor/hm-master-implementation-plan-c431` |
| **Repository runtime baseline (inspection)** | `origin/main` @ merge `63064a4d841dac8a9d86eac1820323e053d9ef58` (P0 merged); plan prep branch HEAD used only for plan file presence |
| **Review date** | 2026-12-09 (UTC) |
| **Scope** | Technical architecture, phase feasibility, VO / DIMO / Billing / ClickHouse boundaries, single-app contract, P0 findings disposition matrix, admission gating — **not** implementation, merge, deploy, or provider/production access |

## Verdict

**PASS_PLAN_FOR_OWNER_REVIEW**

The candidate master plan is a **coherent, internally consistent execution contract** that correctly maps Owner decisions HM-OWN-01…36, accounts for all **28** P0 findings and **2** hypotheses, preserves binding Vehicle Onboarding and Billing invariants, and separates repository certification (P1–P7) from Owner-gated operational work (P8). **No plan-level technical blockers** require rework before Owner review.

**Does not authorize:** plan merge, admission record merge, implementation, autonomous phase execution, production access, credentialed HM/Stripe operations, `AUTHORITY_ACTIVE`, or closure of runtime findings. Unresolved facts in plan §9 remain **P1/P8 execution gates**, not defects in the plan document itself.

---

## Review method

1. Read full plan body at pin `0e1ac297c` (byte-stable SHA-256 verified on review branch).
2. Cross-check §1, §5, and §6 against [`plans/P0_FINDINGS.md`](../plans/P0_FINDINGS.md), [`decisions/OWNER_DECISION_REGISTER_HM_OWN_01_36.md`](../decisions/OWNER_DECISION_REGISTER_HM_OWN_01_36.md), and prep attestation [`HM_MASTER_PLAN_PREP_VALIDATION_2026-12-09.md`](HM_MASTER_PLAN_PREP_VALIDATION_2026-12-09.md).
3. Spot-trace repository runtime at post-P0 `main` for dual-app config, webhook contract gaps, VO convergence flag, parallel HM registration surface, and Billing single-rail guard — to validate plan claims about **current** state and **target** dispositions (not to re-audit P0).
4. Assess phase DAG, exit vocabulary, and governance §7 against `AGENTS.md`, monorepo guardrails, and P0 independent review conclusions.

No production VPS access, provider credentials, or mutating operations.

---

## Pin verification

| Check | Result |
|-------|--------|
| `git show 0e1ac297c:architecture/high-mobility/plans/HM_MASTER_IMPLEMENTATION_PLAN.md \| sha256sum` | **`483550f08b1abb253561c7b40d8c38ce9dad0262cbc930748b5c7e9087c185b7`** — **MATCH** pin file |
| Plan status in document | `CANDIDATE_NOT_ADMITTED` — **AGREE** reviewer must not treat as admitted |

---

## Executive assessment

| Dimension | Result | Notes |
|-----------|--------|-------|
| Technical architecture | **PASS** | Single adapter + VO canonical lifecycle + VDC/CH reuse + Billing outbox-only integration matches platform shape and P0 evidence |
| Phase feasibility | **PASS (conditional)** | P1 contract seal before code is appropriate; P7 blocked on Billing workstream certification is explicit; P8 correctly split from merge authority |
| VO boundaries | **PASS** | Preserves case/activation/readiness, exclusivity, switch semantics, VO-DEC-OWN-3/4/5B/6; forbids arming `VEHICLE_REGISTRATION_CONVERGENCE_BILLING_SINGLE_RAIL` |
| DIMO boundaries | **PASS** | No Rental coupling; minimal shared-contract edits; no trip/segment redefinition; deferred intelligence isolated |
| Billing boundaries | **PASS** | Normal lifecycle + Stripe TEST; F-007 disposition aligns with [`HM_F_007_BILLING_PRECISION.md`](HM_F_007_BILLING_PRECISION.md); no HM-owned policy |
| ClickHouse boundaries | **PASS** | Option C reuse, no cross-DB atomicity fiction, P4 real-engine tests, retention escalation |
| Single HM app (HM-OWN-10) | **PASS (conditional gate)** | Plan does not falsely claim feasibility; P1 CT-01 and §3.2 stop/escalate if one app cannot cover scopes |
| Findings dispositions §5 | **PASS** | All HM-F-001…028 mapped; deferrals F-004/F-011 explicit; operational vs repository closure distinguished |
| Governance / admission | **PASS** | §7.1–7.3 fail-closed; immutable pin; independent reviews required; P8 denied without separate Owner task |

---

## Owner decisions and P0 findings coverage

| Check | Independent result |
|-------|-------------------|
| HM-OWN-01…36 represented in §1 with supersession notes | **AGREE** — matches dedicated register file |
| All 28 findings in §5 matrix | **AGREE** — IDs HM-F-001 through HM-F-028 present; HM-F-021 correctly treated as registry transition, not silent closure |
| Hypotheses HM-H-001, HM-H-002 | **AGREE** — not promoted; P8/P1 evidence required |
| Acceptance matrix §6 maps to phases | **AGREE** — GOV-01/02 every PR; credentialed cases only P8 |
| Prior P0 roadmap phase column vs plan §5 | **Expected drift** — plan §4 states sequence supersedes proposed P0 roadmap; dispositions are authoritative for execution |

**Disposition quality (sample):**

| Finding | Plan disposition | Independent view |
|---------|------------------|------------------|
| HM-F-002 | Same-app scoped safety supersedes separate-stack remedy; operational proof P8 | **SOUND** — consistent with HM-OWN-17/19 and CONFIRMED guard absence in P0; **high implementation risk** until P7/P8 evidence |
| HM-F-007 | Normal Billing + Stripe TEST; `retroactiveAuthorized` preserved | **SOUND** — matches code path and precision doc; not a “suppress billing” workaround |
| HM-F-004 / HM-F-011 | `DEFERRED_BY_OWNER_SCOPE` P5 | **SOUND** — matches HM-OWN-15; severity retained |
| HM-F-015 | `VALIDATED_INTENDED` P1/P3 | **SOUND** — config throws on arm (`vehicle-registration-convergence.config.ts`) |
| HM-F-025…028 | P2 fix + P7 permanent CI | **SOUND** — aligns with webhook investigation and code |

---

## Boundary review: Vehicle Onboarding

**Plan contract:** HM registration flows through existing `VehicleOnboardingCase`, readiness, atomic activation, exclusive provider link, lifecycle outbox via `VehicleRegistryLifecycleOutboxProcessor`; no parallel vehicle-create rail; `VEHICLE_REGISTRATION_HM_ONLY_CANONICAL_ENABLED` path enabled in candidate P3 without arming fatal billing convergence flag.

**Repository spot checks (post-P0 `main`):**

| Observation | Source | Plan alignment |
|-------------|--------|----------------|
| Canonical HM flag defaults off | `vehicle-registration-convergence.config.ts`, `.env.example` | P3 / F-006 — **aligned** |
| `BILLING_SINGLE_RAIL` throws if enabled | `vehicle-registration-convergence.config.spec.ts` | §1.1 / F-015 — **aligned** |
| Parallel HM register HTTP surface (health / full telemetry activate) | `high-mobility-vehicle-register.controller.ts` | P3 explicitly retires bypasses — **gap acknowledged** |
| VO adapter maps `appContainerType` | `high-mobility-onboarding-source.adapter.ts` | P2 single-app migration must reconcile — **planned** |

**Assessment:** VO boundary wording is **correct and enforceable**. P3 scope is **large but necessary**; no plan contradiction with V2B single-rail billing or readiness decisions.

---

## Boundary review: DIMO

**Plan contract:** Preserve DIMO behavior and canonical segments architecture; HM does not feed Trip FSM in this workstream; DIMO changes only where shared telemetry/VDC contracts require minimal delta.

**Assessment:** **PASS** — HM-P5 negative downstream tests and explicit deferral of F-011 prevent silent coupling. No Core→Rental business-service dependency introduced.

---

## Boundary review: Billing

**Plan contract:** HM emits canonical registry lifecycle facts only; P7 exercises disposable PostgreSQL + repository Stripe fixtures; P8 verifies runtime Stripe TEST; no billing suppression; concurrent Billing P3–P7 ownership respected.

**Assessment:** **PASS** — correctly treats Billing as owning authority. P7 prerequisite on certified Billing merges is **realistic** and avoids HM inventing commercial rules. Owner should expect **schedule coupling** between HM-P7 and Billing program state (tracked risk, not plan defect).

---

## Boundary review: ClickHouse and telemetry

**Plan contract:** PostgreSQL current state + existing ClickHouse historical path; inspect actual DDL/writers in P1/P4; no pretend distributed transaction; DIMO regression suite mandatory.

**Assessment:** **PASS** — engineering honesty in §3.5 and TE-05 matches known HM-F-005 gap. Retention policy escalation before real writes is appropriate.

---

## Single HM application (HM-OWN-10)

**Owner decision:** One HM application per deployment/environment; consolidate Health-APP and Telemetry-APP.

**Repository current state (confirms plan motivation, not feasibility proof):**

| Evidence | Location |
|----------|----------|
| Dual container config registered | `high-mobility.config.ts` — `HmDualAppConfig`, `buildAppConfig('HM_HEALTH_APP')` and `HM_TELEMETRY_APP` |
| Separate webhook secrets and routes | `high-mobility-webhook.controller.ts` |
| Default `ENV` when unset | **`live`** for each app — line `const env = (e('ENV') || 'live')` — supports F-001 disposition |
| MQTT host default not env-coupled | `mqtt-v2.high-mobility.com` default — supports F-016 disposition |

**Plan handling:** §3.2 requires P1 to prove one approved app can deliver required scopes/data packs; **stop and escalate** if not — does not authorize a second app (consistent with HM-OWN-10).

**Reviewer conclusion:** Single-app strategy is **the right target** given Owner decision and current dual-app technical debt. **Feasibility is correctly left as P1 CT-01**, not assumed at plan admission. This is a **conditional execution gate**, not a reason to HOLD the plan for Owner review.

---

## Phase DAG and feasibility

```
P0 (merged) → P1 docs/contracts → P2 transport/security → P3 VO/exclusivity/legacy
     → P4 telemetry/CH → P5 connectivity/deferrals → P6 Master Admin UI
     → P7 repository certification → P8 Owner-gated operations
```

| Phase | Feasibility | Reviewer notes |
|-------|-------------|----------------|
| **P1** | **High** | Docs-only; pins provider contracts; maps acceptance IDs to real CI jobs — **does not invent workflow names** (§7.1) |
| **P2** | **Medium–high** | Concentrates critical security findings; credentialed tests deferred — appropriate |
| **P3** | **Medium** | Highest cross-module schema/VO risk; legacy cohort unknown until P8 — plan blocks silent production disposition |
| **P4** | **Medium** | Depends on CH/VLS inspection; real CH test engine requirement is correct |
| **P5** | **High** | Narrow connectivity projection; deferrals explicit |
| **P6** | **Medium** | FEUX + nine-locale + navigation consolidation; G10 closure coordinated with first implementation PR per plan |
| **P7** | **Medium** | External dependency on Billing program; harness vs credentialed distinction clear |
| **P8** | **Governed** | Correctly denied under plan alone; F-012/F-023 close only with evidence |

**Parallel note:** P6 may start read-only FE design/tests disjoint from P4 — **DAG allows**; prerequisites for merge are stated.

---

## Same-server simulator safety (F-002 disposition)

The plan replaces P0’s separate-stack remedy with **scoped same-application controls** (test org allowlist, environment attribution, identity collision prevention, no live outbound mutations, Stripe TEST verification at P8). This matches Owner HM-OWN-17/19 and is **architecturally coherent** with single-VPS production reality.

**Residual technical risk (Owner should understand, not plan blockers):**

1. **Isolation strength** depends on implementation quality of guards in P2/P3/P7 — not provable at plan stage.
2. **Shared HM app** with any production live cohort on same deployment is called out as **stop condition** (§3.7, P8-B) — correct fail-closed posture given HM-H-002 unknown.
3. **Provider switch** between HM and DIMO may be **fixture-only** in free simulator scope (§P8-D) — plan is honest; certification vocabulary must not over-claim.

---

## Governance and admission sequence

| Requirement | Plan § | Independent result |
|-------------|--------|-------------------|
| Immutable plan pin + SHA-256 on admission | 7.3.C | **AGREE** |
| Independent plan + architecture + security reviews per PR class | 7.1.4 | **AGREE** |
| No simulated reviews if subagent unavailable — HOLD | 7.2 | **AGREE** — strong guardrail |
| P8 merge authority ≠ server authority | 4, 7.2 | **AGREE** |
| Preserve P0 historical HOLD snapshots | 0.1, §9 | **AGREE** |
| Coordinator reads full `AGENTS.md` | 7 | **AGREE** |

**Admission sequence A→D (§7.3)** is **complete** for Owner workflow: plan PR → this review → Owner merge → admission record → P1 start.

---

## Conditions and tracked risks (non-blocking for Owner review)

These are **execution and program risks** the Owner should accept or clarify at admission; they do **not** require plan rewrite before review.

| ID | Severity | Description | Plan mitigation |
|----|----------|-------------|-----------------|
| **R-01** | HIGH | One-app OEM/scope feasibility unproven until P1 | CT-01, §3.2 stop/escalate |
| **R-02** | HIGH | F-003 / F-022 commercial and MQTT/schema pins incomplete | P1 contract pin; blocks mutation if unknown |
| **R-03** | HIGH | Same-server credentialed safety not proven until P7/P8 | SE-07, P8 preflight |
| **R-04** | MED | HM-P7 may wait on Billing P3–P7 certification | §2.1, P7 prerequisite |
| **R-05** | MED | Legacy `DIMO_PLUS_HM` / dual-link production cohort unknown | P8-B Owner disposition |
| **R-06** | MED | Stripe runtime mode unverified until P8 | BI-06, OP-01 |
| **R-07** | LOW | G10 Code views debt closes on first HM implementation PR | §0.1 — consistent with P0 acceptance |

---

## Recommendations to Owner (admission decision)

1. **Proceed to Owner review** of plan PR with pin `0e1ac297c` / SHA-256 above; require **separate admission record** before any Cursor Project execution.
2. Treat **P1 exit (`P1_CONTRACTS_SEALED`)** as the first hard gate — especially **CT-01 single-app feasibility** and provider commercial limits (F-003).
3. Accept **intentional deferral** of F-004/F-011 only if Rental redesign dependency is acceptable product-wide.
4. Do **not** interpret repository certification (P7) as simulator certification or production readiness.
5. Preserve append-only P0 HOLD evidence; reconcile merge facts via new closeout rows per plan §0.1.

---

## Reviewer attestation

- I did **not** author `HM_MASTER_IMPLEMENTATION_PLAN.md`, [`HM_MASTER_PLAN_PREP_VALIDATION_2026-12-09.md`](HM_MASTER_PLAN_PREP_VALIDATION_2026-12-09.md), or the plan content pin commit.
- Review is of **plan text at** `0e1ac297ce16568e8aff7be288c08ccf3132f671` only; later attestation commits on the branch that do not alter plan body do not change this review’s scope.
- Spot checks used read-only source inspection on post-P0 `main` equivalence for HM module/config paths cited above.
- **No** production access, provider credentials, Stripe mutations, or implementation changes were performed as part of this review.

---

## Final verdict (normative)

**PASS_PLAN_FOR_OWNER_REVIEW**

**Remaining blockers for implementation:** plan **not admitted**; admission record **not merged**; P1 **not started**; all runtime findings **open** until phase exit evidence.

**Next eligible action (per plan §7.3):** publish plan PR with this review artifact, exact-HEAD CI, and validators; await **explicit Owner authorization** to merge plan and proceed to admission record step **C**.