# WBI P2 — Cross-Workstream Dependency Register (refreshed)

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P2_MASTER_IMPLEMENTATION_PLAN_AND_TERMINAL_CERTIFICATION` |
| **Phase** | P2 — planning authority only |
| **Implementation** | **NOT AUTHORIZED** |
| **Predecessor** | [`p1/CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md`](../p1/CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md) |
| **Reconciliation baseline** | `main` @ `152c38c536e37ef0dad6ac71b9a5c63392031b2e` (2026-12-12) |
| **WBI-P1 merge** | [#2642](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2642) @ `341b053c8ec77ab6d17670ae48417f37f9b80ea1` |

## Status legend

| Status | Meaning |
|--------|---------|
| **VERIFIED** | Repo or Owner evidence supports handoff **today** at named SHA |
| **PROPOSED** | Target contract documented; foreign deliverable or certification pending |
| **BLOCKED** | WBI cannot complete dependent **production** gate without named foreign / Owner action |
| **INDEPENDENT** | WBI may advance admitted phases without waiting on this row (subject to write scope) |

**Refresh rule:** Reconcile foreign SHAs at each implementation phase admission and before **WBI-RELEASE**.

---

## 1. Communication Center (CC)

| ID | Dependency | Direction | Status | Evidence / merge SHA | Blocking scope | Independent work allowed |
|----|------------|-----------|--------|------------------------|----------------|--------------------------|
| **CC-01** | Canonical conversation + reply APIs for projection | CC **producer** → WBI **consumer** | **PROPOSED** | P1 contract [`COMMUNICATION_CENTER_INTEGRATION_AND_MIGRATION.md`](../p1/COMMUNICATION_CENTER_INTEGRATION_AND_MIGRATION.md); adapters on `main` @ `152c38c53`; **no** CC production certification row | **BLOCKS** OD-WBI-005 Phase A (projection default-on) and **WBI-P7** cutover certification | **YES** — WBI-P3–P6, P8–P10 on native store; projection **off** (PARAM-007) |
| **CC-02** | `CommunicationQuickActionExecutorService` decoupled from `WhatsAppAi*` | Shared CC/WBI code | **PROPOSED** | [`research/WBI_EXISTING_AI_DECOUPLING_ANALYSIS.md`](../research/WBI_EXISTING_AI_DECOUPLING_ANALYSIS.md); no merged decouple PR | **BLOCKS** public “AI” rename / OD-WBI-004 marketing clarity in **WBI-P7** | **YES** — non-marketing paths in P3–P6; rename deferred |
| **CC-03** | Operational health backlog for webhook events | CC monitors WBI | **VERIFIED** | `communication-operational-health.*` on `main` @ `152c38c53` | None for messaging RELEASE | **YES** |
| **CC-04** | Inbound media attachment ingest | WBI → CC | **VERIFIED** | Adapter + partial CAP-12 on `main` @ `152c38c53` | None for MVP inbox | **YES** — harden in P7/P9 |
| **CC-05** | Legacy HTTP deprecation timeline | WBI deprecates after CC path | **PROPOSED** | [`p1/MIGRATION_CUTOVER_STRATEGY.md`](../p1/MIGRATION_CUTOVER_STRATEGY.md) | **BLOCKS** legacy route removal in **WBI-P7** / RELEASE checklist | **YES** — dual-path with flags until cutover |

**CC authority:** `architecture/communication/` — WBI **read-only** unless coordinated PR declared.

---

## 2. Outbound Email (EMI)

| ID | Dependency | Status | Evidence / merge SHA | Blocking scope | Independent work allowed |
|----|------------|--------|----------------------|----------------|--------------------------|
| **EMI-01** | Shared Communication product shell (parallel channel) | **VERIFIED** | EMI-P2 master plan merged `73d556ceb6f29f15513dd0c29c618700e2b0de00` ([#2633](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2633)); G-WA-11 channel isolation | None | **YES** |
| **EMI-02** | Cross-channel entitlement isolation (WA off ≠ email off) | **VERIFIED** | OD-WBI-002 binding; EMI OD-002 pattern on `main` @ `152c38c53` | None | **YES** |

**WBI action:** No EMI write scope; do not couple WA meters to email dispatch.

---

## 3. Voice Assistant Platform (VAI)

| ID | Dependency | Status | Evidence / merge SHA | Blocking scope | Independent work allowed |
|----|------------|--------|----------------------|----------------|--------------------------|
| **VAI-01** | Async webhook worker / replay pattern (reference) | **VERIFIED** | Voice module queue/replay on `main` @ `152c38c53`; VAI-P0 [#2622](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2622) sealed | None for **WBI-P5** design | **YES** — implement WA outbox without VAI |
| **VAI-02** | WhatsApp Calling handoff (WBI ingress → VAI session) | **PROPOSED** | [`p1/WHATSAPP_CALLING_VAI_HANDOFF.md`](../p1/WHATSAPP_CALLING_VAI_HANDOFF.md); VAI `MASTER_IMPLEMENTATION_PLAN` **not** admitted | **BLOCKS** **WBI-P11** / calling **RELEASE** only | **YES** — messaging P3–P10, P12–P13 |
| **VAI-03** | Click-to-call from WA thread | **PROPOSED** | Optional; no producer contract | **BLOCKS** VAI-03 product slice only | **YES** |

---

## 4. Merge Orchestration Infrastructure (MOI)

| ID | Dependency | Status | Evidence / merge SHA | Blocking scope | Independent work allowed |
|----|------------|--------|----------------------|----------------|--------------------------|
| **MOI-01** | Coordinator V1.1 liveness / exact-HEAD merge gates | **VERIFIED** | [#2617](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2617) @ `dbe573fb31bca03c701ed3fd53205ac3270a551f`; closeout [#2627](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2627) @ `f223169f51c83190b63f477a1cffa677314f796b` | Autonomous merge **denied** without Owner + MOI scope | **YES** — planning/docs on branch |
| **MOI-02** | WBI-P2 plan PR merge | **PROPOSED** | This operation (branch `cursor/wbi-p2-master-implementation-plan-9201`) | **BLOCKS** Owner Plan Admission record | **YES** — complete P2 artifact bundle |
| **MOI-03** | Multi-PR WBI implementation (`WBI-P3+`) | **PROPOSED** | Requires Owner-admitted plan + declared write scopes per [`MOI_LITE_MASTER_IMPLEMENTATION_PLAN.md`](../../merge-orchestration-infrastructure/MOI_LITE_MASTER_IMPLEMENTATION_PLAN.md) @ `cfc7875d661e6311f366a3726336e3ad66e1b9b9` | **BLOCKS** all runtime phases | N/A until admission |

**Conflict avoidance:** Do not mutate `architecture/merge-orchestration-infrastructure/**` under WBI scope.

---

## 5. Billing / Pricebook

| ID | Dependency | Status | Evidence / merge SHA | Blocking scope | Independent work allowed |
|----|------------|--------|----------------------|----------------|--------------------------|
| **BILL-01** | `addon.whatsapp` catalog / resolver key | **VERIFIED** | `entitlement-resolver.service.ts` `BillingAddonKey.WHATSAPP` → `addon.whatsapp` on `main` @ `152c38c53` | None for **calling resolver** | **YES** |
| **BILL-02** | Runtime enforcement on routes/workers | **BLOCKED** (impl) / **PROPOSED** (plan) | WBI-P0-006 open on `main`; design in [`BILLING_DEPENDENCY_RECONCILIATION.md`](BILLING_DEPENDENCY_RECONCILIATION.md) | **BLOCKS** production outbound without **WBI-P4** guards | **YES** — P3 schema; P4 adds guards **without** meters |
| **BILL-03** | Usage meter schema registration | **PROPOSED** | [`p1/BILLING_USAGE_CONTRACT.md`](../p1/BILLING_USAGE_CONTRACT.md); Billing authority **no** published WA meters | **BLOCKS** **WBI-P12** invoice usage / Stripe usage rows | **YES** — P4 entitlement-only enforcement |
| **BILL-04** | Per-number / template-tier commercial model | **BLOCKED** | OD-WBI-001 B+ implemented in P3; **pricing** Owner-open | **BLOCKS** billed per-number SKUs until Owner + Billing catalog | **YES** — technical multi-number without commercial meters |

Detail: [`BILLING_DEPENDENCY_RECONCILIATION.md`](BILLING_DEPENDENCY_RECONCILIATION.md).

---

## 6. IAM / Users

| ID | Dependency | Status | Evidence / merge SHA | Blocking scope | Independent work allowed |
|----|------------|--------|----------------------|----------------|--------------------------|
| **IAM-01** | `communication:read/write/manage` on WA APIs | **VERIFIED** | WhatsApp controller + `@RequireCommunicationPermission` on `main` @ `152c38c53` | None | **YES** |
| **IAM-02** | `data-authorization:manage` for connect | **VERIFIED** | Documented P0-022; keys stable on `main` | Friction only — not a foreign PR gate | **YES** |
| **IAM-03** | Reminder endpoints permission harmonization | **PROPOSED** | P0-023; `bookings.write` vs `communication.write` | **BLOCKS** consistent RBAC UX in **WBI-P8** reminders | **YES** — core WA IAM in P4 |
| **IAM-04** | `ai-assistant` → `communication` bridge deprecation | **PROPOSED** | P0-035 | **BLOCKS** clean IAM story for automation in **WBI-P7/P10** | **YES** — interim dual keys |

---

## 7. AI Platform (future)

| ID | Dependency | Status | Evidence / merge SHA | Blocking scope | Independent work allowed |
|----|------------|--------|----------------------|----------------|--------------------------|
| **AI-01** | `AiIntentProvider` / `AiReplyProvider` consumer ports | **PROPOSED** | [`p1/AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md`](../p1/AI_DECOUPLING_AND_FUTURE_AI_BOUNDARY.md) | **BLOCKS** LLM-backed auto-reply only | **YES** — all OD-WBI-004 manual/rule paths |
| **AI-02** | Mistral Intelligence Center | **BLOCKED** as WBI dependency | Owner binding: channel works without Mistral | Must **not** block non-AI RELEASE | **YES** — explicit |

---

## 8. Workflows

| ID | Dependency | Status | Evidence / merge SHA | Blocking scope | Independent work allowed |
|----|------------|--------|----------------------|----------------|--------------------------|
| **WF-01** | `WhatsAppAutomationHooksService` event wiring | **BLOCKED** | Registry **NOT_STARTED** ([`SYNQDRIVE_RENTAL_ARCHITECTURE.md`](../../SYNQDRIVE_RENTAL_ARCHITECTURE.md)); P0-017 unwired on `main` | **BLOCKS** **WBI-P10** workflow-triggered automation | **YES** — deterministic rule automation without WF module |

---

## 9. Sequencing (binding — unchanged from P1, P2-confirmed)

1. **CC-02** before public AI rename (**WBI-P7**).
2. **OD-WBI-006** webhook gateway (**WBI-P4**) before production Meta subscription.
3. **BILL-02** entitlement enforcement (**WBI-P4**) **before** relying on **BILL-03** meters (**WBI-P12**).
4. **OD-WBI-001** schema (**WBI-P3**) before multi-number operator UX (**WBI-P8**).
5. **CC-01** certification before projection default-on (**WBI-P7** / OD-WBI-005 Phase A).

## 10. Write-scope contract (implementation preview)

| Path | Owner | WBI P2 docs | WBI impl (admitted) |
|------|-------|-------------|---------------------|
| `architecture/whatsapp/**` | WBI | **YES** | YES |
| `backend/src/modules/whatsapp/**` | WBI | NO | YES when admitted |
| `backend/src/modules/communication/**` | CC | NO | Coordinated (CC-01/02/05) |
| `architecture/billing-saas/**` | Billing | NO | NO |
| `architecture/communication/**` | CC | NO | Read-only |