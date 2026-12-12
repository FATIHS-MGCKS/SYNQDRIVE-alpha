# WBI-P2 — Independent architecture review (documentation bundle)

| Field | Value |
|-------|-------|
| **Reviewer role** | Independent architecture review (docs-only) |
| **Date** | 2026-12-12 |
| **Branch reviewed** | `cursor/wbi-p2-master-implementation-plan-9201` |
| **Scope** | `architecture/whatsapp/MASTER_IMPLEMENTATION_PLAN.md`, `architecture/whatsapp/p2/*`, `architecture/whatsapp/decisions/WBI_OWNER_DECISION_REGISTER.md`, `architecture/whatsapp/p1/TARGET_ARCHITECTURE.md` §8 |
| **Verdict** | **PASS** — phase lexicon reconciled (hub, acceptance, handoffs, billing); ready for manual Owner merge of P2 plan PR |
| **Reconciliation** | Post-review commit: aligned `MASTER_IMPLEMENTATION_PLAN.md` §3–4, `PER_PHASE_ACCEPTANCE_CONTRACTS.md`, `PRODUCER_CONSUMER_HANDOFF_REGISTER.md` with `IMPLEMENTATION_PHASE_REGISTER.md` + DAG |

---

## 1. Executive summary

The P2 bundle correctly maintains **fail-closed authorization posture** (no runtime implementation, no active autonomous merge) and preserves **7/7 approved Owner decisions** in the binding register. Traceability artifacts cover **36 P0 findings**, **50 capabilities + 5 additional targets**, and **16 AI couplings** in dedicated registers.

However, **two authoritative surfaces disagree on what WBI-P3 … WBI-P13 mean**: the hub (`MASTER_IMPLEMENTATION_PLAN.md`) and `PER_PHASE_ACCEPTANCE_CONTRACTS.md` encode one phase model, while `IMPLEMENTATION_PHASE_REGISTER.md`, `PHASE_DEPENDENCY_DAG.md`, `REQUIREMENTS_TRACEABILITY_MATRIX.md`, `FINDINGS_CLOSURE_PLAN.md`, and `CROSS_WORKSTREAM_DEPENDENCY_REGISTER_P2.md` encode another. `PRODUCER_CONSUMER_HANDOFF_REGISTER.md` mixes both. An admitted implementation cannot safely proceed until **one canonical phase ID → objective map** is restored across hub, acceptance, handoffs, and billing reconciliation cross-refs.

---

## 2. Verification checklist

| Criterion | Result | Evidence / notes |
|-----------|--------|------------------|
| **7/7 OD preserved** | **PASS** | [`decisions/WBI_OWNER_DECISION_REGISTER.md`](../decisions/WBI_OWNER_DECISION_REGISTER.md): OD-WBI-001 … 007 **APPROVED**, 0 pending; binding text intact |
| **36 findings traced** | **PASS** | [`p2/FINDINGS_CLOSURE_PLAN.md`](../p2/FINDINGS_CLOSURE_PLAN.md) §3: WBI-P0-001 … 036; baseline row count in register; [`p2/REQUIREMENTS_TRACEABILITY_MATRIX.md`](../p2/REQUIREMENTS_TRACEABILITY_MATRIX.md) Part B mirrors 36 rows |
| **50 + 5 capabilities** | **PASS** | RTM header: CAP-01 … 50 + WBI-TGT-051 … 055; [`p2/CAPABILITY_COVERAGE_PLAN.md`](../p2/CAPABILITY_COVERAGE_PLAN.md) §2–§3 |
| **16 AI couplings** | **PASS** | [`p2/AI_COUPLING_MIGRATION_PLAN.md`](../p2/AI_COUPLING_MIGRATION_PLAN.md) §2: couplings 4.1 … 4.16; RTM references plan (98-row RTM = 7 + 36 + 50 + 5, couplings externalized) |
| **No autonomous merge claimed active** | **PASS** | [`p2/PROPOSED_AUTONOMOUS_ADMISSION_RECORD.md`](../p2/PROPOSED_AUTONOMOUS_ADMISSION_RECORD.md): `PROPOSED` / `NOT ACTIVE`, `AUTONOMOUS_EXECUTION_ACTIVE=NO`; matrix rows **DENIED**; no live `ADMITTED` + `YES` on branch |
| **No runtime authorized** | **PASS** | Hub status, phase register, completion evidence, and p2 registers uniformly state **NOT AUTHORIZED**; P2 scope = documentation only |
| **Phase IDs WBI-P3 … PBI-P13 match mandate** | **BLOCKING** | See §3 — **two incompatible phase lexicons** |
| **Billing / CC / VAI boundaries** | **PARTIAL PASS** | [`p2/CROSS_WORKSTREAM_DEPENDENCY_REGISTER_P2.md`](../p2/CROSS_WORKSTREAM_DEPENDENCY_REGISTER_P2.md) + [`p2/BILLING_DEPENDENCY_RECONCILIATION.md`](../p2/BILLING_DEPENDENCY_RECONCILIATION.md) state correct consume-only, CC-01/VAI-02 gates, AI-02 non-blocking — **when read with canonical register**; contradictions in hub/handoff weaken enforceability (§3) |
| **P1 TARGET §8 readiness alignment** | **PASS** (planning) | [`p1/TARGET_ARCHITECTURE.md`](../p1/TARGET_ARCHITECTURE.md) §8 gates reflected in hub §5 and cross-workstream register; merge ≠ admission explicit |

---

## 3. BLOCKING findings

### B-01 — Dual phase semantics (hub + acceptance vs canonical register)

**Canonical model** (explicitly named canonical in [`p2/PRODUCER_CONSUMER_HANDOFF_REGISTER.md`](../p2/PRODUCER_CONSUMER_HANDOFF_REGISTER.md) §5 footer): [`p2/IMPLEMENTATION_PHASE_REGISTER.md`](../p2/IMPLEMENTATION_PHASE_REGISTER.md), aligned with [`p2/PHASE_DEPENDENCY_DAG.md`](../p2/PHASE_DEPENDENCY_DAG.md), RTM, findings closure legend.

| Phase ID | Canonical register (authoritative) | Hub [`MASTER_IMPLEMENTATION_PLAN.md`](../MASTER_IMPLEMENTATION_PLAN.md) §3 |
|----------|--------------------------------------|-------------------------------------------------------------------------------|
| **WBI-P3** | Multi-tenant persistence / identity | Security pre-exposure (secrets, env — **no** schema emphasis) |
| **WBI-P4** | Security, IAM/RBAC, entitlement, **gateway** | Central gateway only (no combined IAM framing) |
| **WBI-P5** | Durable async messaging (OD-007) | Entitlement + IAM (OD-002) |
| **WBI-P6** | Meta / Embedded Signup (OD-003) | Async messaging (OD-007) + meter hooks |
| **WBI-P7** | CC integration + legacy migration | Multi-number tenancy (OD-001) |
| **WBI-P8** | Master/Org admin UI + **9 locales** | Embedded Signup |
| **WBI-P9** | Templates, media, Flows | Templates/media (partial overlap with canonical P9) |
| **WBI-P10** | Deterministic automation (OD-004) | CC projection (OD-005) |
| **WBI-P11** | WhatsApp Calling → VAI (VAI-02) | Automation / AI decoupling (OD-004) |
| **WBI-P12** | Billing usage / metering (BILL-03) | Operator UX + i18n |
| **WBI-P13** | Terminal certification | Certification (aligned label; acceptance criteria conflated with wrong prior phases) |

**Impact:** Owner decision → phase mapping in hub §4 assigns OD-001 to **P7, P10** (canonical: **P3, P7, P8**), OD-002 to **P5, P6** (canonical: **P4, P12**), OD-007 to **P6** (canonical: **P5**), etc. Implementation PRs cannot be scoped or certified against conflicting acceptance tables.

**Required remediation:** Realign hub §3–§4 and [`p2/PER_PHASE_ACCEPTANCE_CONTRACTS.md`](../p2/PER_PHASE_ACCEPTANCE_CONTRACTS.md) section bodies to **IMPLEMENTATION_PHASE_REGISTER** (or formally supersede register with Owner-approved amendment — not present today).

---

### B-02 — Per-phase acceptance contracts encode the stale lexicon

[`p2/PER_PHASE_ACCEPTANCE_CONTRACTS.md`](../p2/PER_PHASE_ACCEPTANCE_CONTRACTS.md) acceptance rows follow the hub ordering, not the register:

| Phase | Acceptance doc primary intent | Register primary intent |
|-------|------------------------------|-------------------------|
| **P3** | No new Meta routes; env/kill-switch | Prisma multi-number foundation |
| **P4** | Webhook verify / quarantine / unique index | Gateway **+** entitlement (OD-002 + OD-006) |
| **P5** | `addon.whatsapp` guards (OD-002) | Outbox / BullMQ (OD-007) |
| **P6** | Async dispatch / DLQ (OD-007) | Embedded Signup (OD-003) |
| **P7** | Multi-number migration | CC projection (OD-005) |
| **P8** | Embedded Signup | FEUX / i18n (9 locales) |
| **P10** | CC-01 projection (OD-005) | Automation (OD-004) |
| **P11** | Automation / `WhatsAppAi*` (OD-004) | Calling / VAI-02 |
| **P12** | Quarantine/reconcile **UI** | Billing metering (BILL-03) |

**Impact:** Certification gates attached to phase IDs are **wrong labels** for the work described in RTM and findings closure.

**Required remediation:** Rewrite acceptance sections to match register objectives; preserve security-before-exposure as **cross-cutting sequencing** (P3→P4 hard edge in DAG), not as a conflation of P3 with “security-only” excluding persistence.

---

### B-03 — Billing phase pointers inconsistent across bundle

| Document | BILL-02 enforcement phase | Meter emission phase |
|----------|---------------------------|----------------------|
| [`p2/BILLING_DEPENDENCY_RECONCILIATION.md`](../p2/BILLING_DEPENDENCY_RECONCILIATION.md) | **WBI-P4** | **WBI-P12** (BILL-03) |
| [`p2/CROSS_WORKSTREAM_DEPENDENCY_REGISTER_P2.md`](../p2/CROSS_WORKSTREAM_DEPENDENCY_REGISTER_P2.md) §9 | **WBI-P4** before BILL-03 **WBI-P12** | Consistent |
| Hub [`MASTER_IMPLEMENTATION_PLAN.md`](../MASTER_IMPLEMENTATION_PLAN.md) §3.1 | **WBI-P5** | **WBI-P6** (“meter emit hooks”) |
| [`p2/PRODUCER_CONSUMER_HANDOFF_REGISTER.md`](../p2/PRODUCER_CONSUMER_HANDOFF_REGISTER.md) | H-BILL-ENT-v1 min phase **P5**; H-BILL-METER-v1 **P6** | Conflicts with billing reconciliation |

**Impact:** Foreign-workstream gates and WBI phase admission cannot agree on when production send is entitlement-gated vs meter-ready.

**Required remediation:** Single billing sequence: **P4** entitlement-only guards (per reconciliation doc); **P12** meter emission after BILL-03; update hub §3.1 and handoff register min phases.

---

### B-04 — Producer/consumer handoff register contradicts persistence phase

[`p2/PRODUCER_CONSUMER_HANDOFF_REGISTER.md`](../p2/PRODUCER_CONSUMER_HANDOFF_REGISTER.md) §5 **WBI-P3** checklist states “Multi-number schema **deferred to P7**” while register **P3** objective is multi-tenant persistence including OD-WBI-001 schema (`H-WBI-IDENT-v1` listed at **P7** in §3).

**Impact:** Data model migration sequencing ambiguous for MOI write scopes and CC filter prerequisites (cross-workstream §9 item 4: OD-WBI-001 schema **P3** before multi-number UX **P8**).

**Required remediation:** Align H-WBI-IDENT-v1 and P3 checklist with register P3/P7 split (schema vs CC binding) per P1 logical model.

---

## 4. Non-blocking observations (quality)

| ID | Topic | Note |
|----|-------|------|
| N-01 | FINDINGS_CLOSURE §4 rollup | Duplicate **WBI-P4** severity rows; arithmetic still covers findings via §3 matrix |
| N-02 | CAPABILITY_COVERAGE §4 workload | Duplicate **WBI-P4** workload row |
| N-03 | RTM vs AI couplings | 16 couplings fully in AI migration plan; RTM does not add AI-CPL rows (documented 98-row scope) — acceptable if AI plan remains mandatory companion |
| N-04 | CAP-32 / WBI-TGT-054 | Calling listed as **WBI-P13+** in capability plan vs **WBI-P11** in register — clarify optional slice vs dedicated phase |
| N-05 | PROPOSED_AUTONOMOUS_ADMISSION §3 | Legacy labels “P2-1 … P2-8” vs WBI-P3–P13 — template only; mark superseded when matrix refreshed |
| N-06 | WBI-P0-026 locale work | Split across **P7+P10** in findings vs **P8** UX phase — harmonize when acceptance realigned |

---

## 5. Passed governance themes (retain)

1. **Owner decisions:** Binding register unchanged; P2 does not self-approve commercial ODs ([`p2/COMMERCIAL_OWNER_DECISION_CANDIDATE_REGISTER.md`](../p2/COMMERCIAL_OWNER_DECISION_CANDIDATE_REGISTER.md)).
2. **Lifecycle vocabulary:** Planned vs admitted vs implemented vs production-verified separated (hub §6; completion evidence).
3. **CC boundary:** WBI projects; CC canonical inbox; CC-01 blocks default projection; no second inbox authority (OD-WBI-005).
4. **VAI boundary:** Calling ingress in WBI; session/audio in VAI; VAI-02 **PROPOSED** blocks calling RELEASE only, not messaging critical path (DAG §2).
5. **AI boundary:** No LLM in WBI; AI-02 must not block non-AI milestones; 16 couplings remediated without Mistral (AI migration plan §1).
6. **Security-before-exposure:** P3→P4 hard sequence before production Meta webhook subscription (DAG; completion evidence) — concept sound; must not be implemented by mislabeling P3 as “non-persistence security only.”
7. **Autonomous execution:** Explicitly inactive; Owner manual merge of plan PR; separate `WBI_P2_OWNER_PLAN_ADMISSION` (hub §8).

---

## 6. P1 §8 readiness gates (planning lens)

[`p1/TARGET_ARCHITECTURE.md`](../p1/TARGET_ARCHITECTURE.md) §8 items:

| Gate | P2 bundle treatment |
|------|---------------------|
| P1 merged + ledger | **SATISFIED** (predecessor cited in hub / evidence) |
| CC-01 VERIFIED | **PROPOSED** path; blocks default projection — documented |
| BILL-02 resolver on enforcement paths | Design **SATISFIED** in reconciliation **if** phase = P4 (not if hub P5/P6) |
| VAI-02 ≥ PROPOSED | **SATISFIED** |
| P2 Master Plan Owner admission | **Separate operation** — correct |

Planning-only gate for **documentation** merge: **acceptable**. **Implementation admission:** **BLOCKED** until B-01 … B-04 resolved.

---

## 7. Recommended actions before Owner Plan Admission

1. **Reconcile** hub §3, §4, §3.1 with `IMPLEMENTATION_PHASE_REGISTER` + DAG (single source of truth).
2. **Rewrite** `PER_PHASE_ACCEPTANCE_CONTRACTS.md` to match reconciled register (or regenerate from RTM phase column).
3. **Fix** billing and handoff min-phase tables to match `BILLING_DEPENDENCY_RECONCILIATION.md` and cross-workstream §9.
4. **Re-run** internal consistency pass: every `WBI-Pn` reference in p2/ should resolve to the same objective string.
5. **Optional:** Append AI-CPL-01 … 16 rows to RTM Part F for single-matrix auditors (non-blocking if AI plan stays mandatory).

---

## 8. Verdict

| Verdict | **BLOCKING** |
|---------|----------------|
| **Docs-only P2 PR merge** | Owner may merge **only** if treated as **draft plan** requiring mandatory reconciliation PR before `WBI_P2_OWNER_PLAN_ADMISSION` |
| **Owner Plan Admission / WBI-P3+ implementation** | **Do not admit** until B-01 … B-04 closed and evidence of cross-document consistency review attached |

---

## 9. ARCHITECTURE_GOVERNANCE (reviewer)

```
ARCHITECTURE_GOVERNANCE
- substantive_change: NO (independent review artifact only)
- registry_review: NOT_APPLICABLE
- reason: Third-party documentation review; no module code or registry mutation in this review commit.
```