# HM Master Implementation Plan — independent security review

| Field | Value |
|-------|-------|
| **Reviewer role** | Independent security plan reviewer (not plan author; not P0 audit author; no implementation on this branch for HM runtime) |
| **Review type** | **Plan contract review** per plan §7.3.B — not implementation certification, not P2 exit security sign-off |
| **Plan path** | `architecture/high-mobility/plans/HM_MASTER_IMPLEMENTATION_PLAN.md` |
| **PLAN_CONTENT_COMMIT_SHA (pin)** | `0e1ac297ce16568e8aff7be288c08ccf3132f671` |
| **PLAN_CONTENT_SHA256** | `483550f08b1abb253561c7b40d8c38ce9dad0262cbc930748b5c7e9087c185b7` |
| **Pin verification** | `git show 0e1ac297c:architecture/high-mobility/plans/HM_MASTER_IMPLEMENTATION_PLAN.md \| sha256sum` → hash matches [`HM_MASTER_PLAN_CONTENT_PIN.md`](HM_MASTER_PLAN_CONTENT_PIN.md) |
| **Review branch** | `cursor/hm-master-implementation-plan-c431` |
| **Branch HEAD at review** | Matches pinned plan body (no drift `git diff 0e1ac297c HEAD -- plans/HM_MASTER_IMPLEMENTATION_PLAN.md`) |
| **P0 baseline reference** | Merge `63064a4d841dac8a9d86eac1820323e053d9ef58`; runtime evidence @ audit base `7d22e19dd29733bfeabced937f9135e99ea7e416` |
| **Review date** | 2026-12-09 (UTC) |
| **Scope** | Tenant isolation; webhook and MQTT ingress security; shared-server official-simulator safety; P0 findings **HM-F-002**, **HM-F-007**, **HM-F-008**, **HM-F-014**; governance gates §6–§7 |

## Verdict

**`PASS_PLAN_FOR_OWNER_REVIEW`**

The pinned candidate plan (v1.0 @ `0e1ac297c`) defines an **adequate security execution contract** for Owner review and admission sequencing (plan §7.3). Residual risks are **explicitly deferred** to P1 normative contracts, P2 repository repairs, and P8 owner-gated operational proof — not silently closed.

**Does not authorize:** plan merge, admission, implementation, autonomous merge matrix activation, production access, credentialed simulator use, sandbox fleet certification, or closure of HM-F-002/007/008/014 at runtime.

**Owner review conditions (non-blocking for this verdict):** before admitting execution, Owner should confirm acceptance of HM-OWN-17..21 commercial path (Stripe TEST + test-org scope **without** activation-billing suppression) and ensure P1 seals the concrete test-org allowlist / provenance representation called out in §3.7 and §9.

---

## Method

1. Read immutable plan body at pin SHA (not paraphrase).
2. Cross-check security contracts against P0 evidence: [`SANDBOX_ISOLATION_ASSESSMENT.md`](SANDBOX_ISOLATION_ASSESSMENT.md), [`WEBHOOK_CONTRACT_INVESTIGATION.md`](WEBHOOK_CONTRACT_INVESTIGATION.md), [`HM_F_002_GUARD_INSPECTION.md`](HM_F_002_GUARD_INSPECTION.md), [`HM_F_007_BILLING_PRECISION.md`](HM_F_007_BILLING_PRECISION.md), [`CONTROL_PLANE.md`](CONTROL_PLANE.md).
3. Spot-trace current repository behavior only to validate **plan↔baseline alignment** (gaps expected pre-P2).
4. Map plan acceptance IDs **SE-01..SE-07**, **VO-04**, **TE-03**, **TE-07**, **BI-06**, **OP-01..OP-05** to scoped topics.

---

## 1. Tenant isolation

### Plan contract (adequate)

| Plan anchor | Security obligation |
|-------------|---------------------|
| HM-OWN-30, §3.1 | Cross-org duplicate handling without identity leakage; event-time attribution; no VIN-only authorization to adopt another org’s vehicle |
| §3.3 VO-04, §6 | Competing claims, env/app provenance, no duplicate canonical row or active link, no tenant disclosure |
| §3.5 TE-03, TE-07 | Stale binding rejection; preactivation mirrors cannot become operational state; retention/deletion across stores without cross-tenant leakage |
| §3.2 (webhook) | Wrong app/environment/tenant cannot mutate canonical data; no unsolicited Vehicle creation |
| §2 authority table | IAM/Master Admin must not bypass central VO contracts |

P3 exit **P3-B** and telemetry **TE-07** require PostgreSQL-backed negative tests — appropriate for monolith multi-tenant isolation.

### Baseline alignment (pre-implementation)

- HM admin/register HTTP paths enforce tenant policy (`high-mobility-tenant-access.policy`, integration spec on register/discovery) — **partial** control; not a substitute for VO exclusivity and webhook attribution.
- Webhook processing resolves `highMobilityVehicle` by VIN/reference **without org scoping** in lookup (`high-mobility-webhook.service.ts`) — **KNOWN GAP**; plan **SE-04** / P2 tenant-vehicle guard correctly targets this.
- Shared `DATABASE_URL`: tenant scoping on rows is necessary but **insufficient** for sandbox/live coexistence (**HM-F-002**).

### Security plan assessment

**PASS** — tenant isolation is treated as a **first-class invariant** across VO, telemetry, webhooks, and UI authorization, with mandatory negative tests and P8 operational verification. P1 must finalize provenance fields (§3.1) without weakening HM-OWN-30.

---

## 2. Webhook and MQTT security

### Webhook — plan contract (strong; supersedes NODE_ENV pattern)

Plan §3.2 and **SE-03..SE-05** require:

- Canonical **`X-HM-Signature-256`** over **exact raw bytes**; constant-time compare; no JSON reserialize fallback.
- **Fail-closed on any reachable integration endpoint** when secret missing — plan §3.1 explicitly rejects **global NODE_ENV-based** security assumptions (line 116), which is the correct contract upgrade over today’s `NODE_ENV=production` gate (**HM-F-008**).
- **`X-HM-Delivery`** durable dedupe; altered-payload handling; nested envelope decoder (**HM-F-025..027**).
- No vehicle creation from unsolicited webhooks; transactional inbox pattern.

P2 exit mandates real PostgreSQL inbox tests and negative legacy-header tests — appropriate.

### Webhook — baseline (mismatches plan; expected OPEN)

| Control | Baseline @ P0 | Plan disposition |
|---------|---------------|------------------|
| Header | `x-hm-signature` only | P2 → **HM-F-025** |
| Non-prod unsigned | Secret absent → skip verify | P2 → **HM-F-008** (contract: reachable-endpoint fail-closed) |
| Delivery ID | Not implemented | P2 → **HM-F-026** |
| Payload | Flat DTO | P2 → **HM-F-027** |
| Tests | None | P2/P7 → **HM-F-028** |

[`WEBHOOK_CONTRACT_INVESTIGATION.md`](WEBHOOK_CONTRACT_INVESTIGATION.md) consistent with plan §5 matrix.

### MQTT — plan contract (adequate)

- **SE-02**, **SE-06**: broker/cert/topic must match pinned sandbox contract; sandbox cannot issue live mutations; reconnect/leadership without duplicate external effects (**HM-F-016**).
- **HM-H-001**: no topic substring assumption — correct epistemic hygiene.
- P2 consolidates dual Health/Telemetry consumers (**HM-F-009**) into single-app transport authority.

### Security plan assessment

**PASS** — webhook/MQTT requirements are **complete relative to P0 HIGH findings** and aligned with public contract pin work in P1. **Condition:** P1 must pin MQTT namespace from official sources; P2 implementation must implement fail-closed semantics per **reachable route**, not only `NODE_ENV`.

---

## 3. Shared-server official simulator safety (HM-OWN-17..21, §3.7)

### Plan contract (adequate for same-app model)

Owner superseded separate SYNQDRIVE sandbox infrastructure. Plan defines a **minimal safety contract**:

| Control | Plan requirement |
|---------|------------------|
| Environment | One HM app per deployment; never multiplex live + sandbox credentials (**HM-OWN-10**, §3.1) |
| Outbound | Fail-closed at mutation boundaries; no live clearance/DELETE/billable calls during simulator work (§3.2, §3.7) |
| Stripe | Verify runtime **TEST** via existing guards; **no** mode flip; LIVE/unknown → HOLD (§3.7, **BI-06**, P8-B) |
| Scope | Dedicated test org + bounded allowlist for credentialed writes; collision checks (§3.7) |
| Billing | Normal lifecycle outbox + Stripe TEST — **no suppression** of activation events (**HM-OWN-21**); 100% discount optional, not a safety guard |
| Preflight | P8-A/B stop conditions before any server mutation |
| Certification vocabulary | Distinguishes fixture pass vs credentialed pass (**P7**, **P8-D**) |

[`SANDBOX_ISOLATION_ASSESSMENT.md`](SANDBOX_ISOLATION_ASSESSMENT.md) **NOT_SAFE_YET** remains valid for **current** runtime; plan correctly positions **operational proof** at P8, repository guards at P2/P7.

### Residual plan dependency (Owner-visible, not a HOLD)

§3.7’s test-org fence is intentionally **normative-not-prescriptive** until P1 seals exact mechanism (allowlist table, org flag, or equivalent). Security reviewer requires P1 contract artifact mapping **SE-02**, **SE-07**, **BI-06**, and §3.7 checklist to concrete config/schema — already scheduled in P1 §4 item 3.

### Security plan assessment

**PASS** — same-server simulator safety is **honest**: it does not claim isolation today; it binds certification to verified Stripe TEST, HM sandbox app, outbound guards, scoped tenant, and owner-gated P8. Escalation paths forbid silent global mode flips and infrastructure workarounds.

---

## 4. Focused P0 findings — plan disposition review

### HM-F-002 — No guard against sandbox credentials on shared DB (HIGH)

| Aspect | Assessment |
|--------|------------|
| P0 evidence | **CONFIRMED** — no HM boot/CI guard; single `DATABASE_URL` ([`HM_F_002_GUARD_INSPECTION.md`](HM_F_002_GUARD_INSPECTION.md)) |
| Owner decision | HM-OWN-17..19 reject separate stack; **safety finding retained** |
| Plan §5 row | P2/P3/P7/P8: provenance, identity-collision fences, tenant/event fences, exact environment, preflight, no live effects |
| Acceptance | **SE-01**, **SE-02**, **TE-03**, **OP-01**, **OP-04** |
| Verdict | **PLAN_ADEQUATE** — disposition does **not** falsely close finding; operational proof explicitly **PENDING P8** |

### HM-F-007 — Simulator billing side effects (HIGH)

| Aspect | Assessment |
|--------|------------|
| P0 evidence | Activation → outbox → quantity path **CONFIRMED**; `retroactiveAuthorized: true` **INTENDED** ([`HM_F_007_BILLING_PRECISION.md`](HM_F_007_BILLING_PRECISION.md)) |
| Owner decision | HM-OWN-21 supersedes P1 **billing suppression** proposal |
| Plan §5 row | P2/P7/P8: Stripe TEST, test org/scope, verified no **live** payment/provider effects; preserve event-time semantics |
| Acceptance | **BI-01..BI-06**, §3.7 Stripe preflight |
| Verdict | **PLAN_ADEQUATE** — commercial sandbox risk is **acknowledged** and gated on **verified Stripe TEST** + scoped tenant, not false “no billing events.” Owner must accept HM-OWN-21 explicitly at admission. |

### HM-F-008 — Non-production unsigned webhook acceptance (HIGH)

| Aspect | Assessment |
|--------|------------|
| P0 evidence | `verifySignature` skips when secret missing and `NODE_ENV !== 'production'` |
| Plan contract | Reachable endpoints fail-closed; **SE-03**; anti–NODE_ENV assumption §3.1 |
| Plan §5 row | P2 fail-closed + raw-body negative tests |
| Verdict | **PLAN_ADEQUATE** — plan contract **strictER** than baseline; P2 mandatory. |

### HM-F-014 — Live fleet DELETE via org offboarding flag (HIGH)

| Aspect | Assessment |
|--------|------------|
| P0 evidence | `ORGANIZATION_OFFBOARDING_PROVIDER_DISCONNECT_LIVE=1` enables live HM DELETE path ([`CONTROL_PLANE.md`](CONTROL_PLANE.md)) |
| Plan contract | P2 outbound mode/scope guard; protect DELETE/offboarding; **SE-07**; P8 zero live calls in simulator scope |
| Coordination | Organizations module ownership preserved; no unrelated offboarding redesign |
| Verdict | **PLAN_ADEQUATE** — requires P2 guards tie **HM environment** to live DELETE, not flag alone; P8 proves absence of unintended live DELETE during simulator certification. |

---

## 5. Governance and review gates (plan-level)

| Gate | Security relevance | Assessment |
|------|-------------------|------------|
| §6 SE-01..SE-07 | Minimum security acceptance catalog | **Complete** for scoped P0 HIGH/CRIT ingress/egress issues |
| §7.1 item 4 | Independent security review each substantive PR | **Required** — this document does **not** substitute |
| §7.2 | P8-B/C/D **DENIED** until separate Owner task | **Correct** fail-closed |
| §7.3.B | Plan review prerequisite before admission | **This review** |
| §9 unresolved facts | Provider/MQTT/production cohort | **Explicit** — no invented safety claims |

Plan status remains **`CANDIDATE_NOT_ADMITTED`** / implementation **DENIED** — consistent with verdict.

---

## 6. Issues and recommendations (plan text only)

| ID | Severity | Topic | Recommendation |
|----|----------|-------|----------------|
| SEC-PLAN-01 | INFO | HM-F-007 Owner tradeoff | Record explicit Owner acknowledgment at admission that **quantity ledger events may occur** under Stripe TEST for simulator activations (HM-OWN-21). |
| SEC-PLAN-02 | LOW | Test-org fence specificity | P1 contract must name allowlist mechanism and negative tests (**SE-07**, §3.7) — plan already schedules; track as admission dependency. |
| SEC-PLAN-03 | LOW | Webhook staging parity | P2 task wording should reference §3.1 “no NODE_ENV-based assumption” when implementing HM-F-008 so staging with `NODE_ENV=production` cannot skip HMAC. |
| SEC-PLAN-04 | INFO | P0 HOLD preservation | Plan §0.1 preserves historical HOLD records — security findings remain OPEN until P2/P8 evidence. |

No **SEC-PLAN-*** item rises to **plan HOLD**; all are traceable to P1/P2/P8 deliverables already in the DAG.

---

## 7. Comparison to P0 sandbox verdict

| P0 driver | Plan addresses? |
|-----------|-----------------|
| HM-F-001 default live | **SE-01**, P2, P8 |
| HM-F-002 shared DB | **§3.7**, **SE-02**, HM-F-002 disposition (operational pending) |
| HM-F-007 billing path | **§3.7**, **BI-06**, Owner TEST-only policy |
| HM-F-008 webhook | **SE-03**, P2 |
| HM-F-014 live DELETE | **SE-07**, P2/P8 |
| HM-F-016 MQTT env | **SE-02**, P2 |
| HM-F-025..028 webhook contract | **SE-03..SE-05**, P2/P7 |

P0 **`NOT_SAFE_YET`** is **compatible** with **`PASS_PLAN_FOR_OWNER_REVIEW`**: the plan is a forward contract, not a certification of present safety.

---

## 8. Explicit non-claims

- No production VPS inspection performed.
- No credentialed HM/Stripe/provider calls.
- No validation of one-app OEM scope feasibility (P1 **CT-01**).
- No P2-phase security sign-off for merged code.
- Registry coverage remains **`AUDIT_IN_PROGRESS`**; no `AUTHORITY_ACTIVE` promotion.

---

## ARCHITECTURE_GOVERNANCE

```
ARCHITECTURE_GOVERNANCE
- substantive_change: YES
- affected_modules: High Mobility (evidence only)
- authority_updates: none (evidence artifact only per task scope)
- registry_review:
  - module: High Mobility
    result: UNCHANGED
    registry_status_before: AUDIT_IN_PROGRESS
    registry_status_after: AUDIT_IN_PROGRESS
    reason: Independent security plan review evidence appended; no registry metadata change
- cross_module_authorities_reviewed: Organizations (HM-F-014 offboarding flag semantics), Vehicle Onboarding/Billing (HM-F-007 boundaries) — plan cross-references only
- authority_validators: not rerun (docs-only evidence under architecture/high-mobility/evidence/)
- central_registry_validator: not required for evidence-only append per task constraint
- SynqDrive Code → Changes: not updated (task limited to single evidence file)
- SynqDrive Code → Architektur: not updated (no implementation/architecture graph change)
- localization: no user-facing product copy changed
```

---

**Final security plan verdict:** **`PASS_PLAN_FOR_OWNER_REVIEW`** @ plan pin `0e1ac297ce16568e8aff7be288c08ccf3132f671`.