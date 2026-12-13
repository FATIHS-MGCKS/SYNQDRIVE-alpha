# WBI P2 — Billing Dependency Reconciliation (BILL-02 / 03 / 04)

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P2_MASTER_IMPLEMENTATION_PLAN_AND_TERMINAL_CERTIFICATION` |
| **Phase** | P2 — planning reconciliation |
| **Implementation** | **NOT AUTHORIZED** |
| **Normative P1 contract** | [`p1/BILLING_USAGE_CONTRACT.md`](../p1/BILLING_USAGE_CONTRACT.md) |
| **Owner binding** | OD-WBI-002 A+ — runtime `addon.whatsapp` enforcement |
| **Billing authority** | [`architecture/billing-saas/`](../../billing-saas/) — **consume only** |

## 1. Problem statement (repo-verified)

| Finding | State on `main` @ `152c38c53` |
|---------|-------------------------------|
| **WBI-P0-006** | `EntitlementResolverService` maps `BillingAddonKey.WHATSAPP` → `addon.whatsapp`; WhatsApp/Communication send paths **do not** fail-closed |
| **BILL-03** | Proposed meter keys documented; **no** Billing-published canonical meter definitions for WhatsApp events |
| **BILL-04** | OD-WBI-001 B+ requires per-number **technical** model; **commercial** per-number pricing unset |

**Principle:** WBI must **not** invent prices, SKUs, or Stripe amounts in architecture or code comments presented as binding.

---

## 2. Dependency rows — reconciled target sequence

| ID | P1 status | P2 reconciliation | Primary WBI phase | Foreign owner |
|----|-----------|-------------------|---------------------|---------------|
| **BILL-01** | VERIFIED | No change — consume resolver only | All | Billing (catalog key stable) |
| **BILL-02** | BLOCKED | **Split:** (a) **entitlement enforcement** in **WBI-P4** without meters; (b) production send **BLOCKED** until (a) merged | **WBI-P4** | WBI + coordinated CC guard |
| **BILL-03** | PROPOSED | Meter **emission** deferred to **WBI-P12**; schema registration **precedes** emission | **WBI-P12** | Billing publishes `H-BILL-METER-v1` |
| **BILL-04** | **APPROVED policy** / **OPEN values** | Commercial shape **5/5 APPROVED** — [`decisions/WBI_COMMERCIAL_AND_PARAMETER_OWNER_DECISION_REGISTER.md`](../decisions/WBI_COMMERCIAL_AND_PARAMETER_OWNER_DECISION_REGISTER.md); numerics in [`OPEN_COMMERCIAL_AND_PARAMETER_VALUES_REGISTER.md`](OPEN_COMMERCIAL_AND_PARAMETER_VALUES_REGISTER.md) | **WBI-P12** | Owner + Billing |

---

## 3. Safe entitlement enforcement **before** meters (WBI-P4)

Implementation may proceed **without** BILL-03 closure when **all** of the following hold:

| Rule | Detail |
|------|--------|
| **Single resolver entry** | Guards call `EntitlementResolverService` (or shared guard delegating to it) — **no** forked entitlement tables in WBI |
| **Fail-closed surfaces** | Per [`p1/BILLING_USAGE_CONTRACT.md`](../p1/BILLING_USAGE_CONTRACT.md) §2.1: connect/disconnect/config mutation, outbound send (HTTP + worker), webhook→auto-send enqueue, reminder dispatch |
| **CC channel independence** | Loss of `addon.whatsapp` **must not** disable email, telephony, or in-app CC (OD-WBI-002) |
| **No usage billing side effects** | P4 guards **do not** emit meter events or Stripe usage records |
| **Suspension policy** | **WBI-OD-COMM-001 B+** grace policy binding — grace **duration** still compliance-open |
| **Diagnostics** | Master Admin read-only telemetry may remain allowed when entitlement inactive (**Owner-tuned**; OD-WBI-002 read-only diagnostics) |

**Verification:** Contract tests in [`p1/VERIFICATION_ACCEPTANCE_CONTRACT.md`](../p1/VERIFICATION_ACCEPTANCE_CONTRACT.md) billing guard suite — **required** before WBI-P4 phase certification.

---

## 4. BILL-03 — meter design handoff (WBI-P12)

WBI **proposes** event keys in P1; Billing **owns** registration, aggregation, Stripe mapping.

| Step | Owner | Action |
|------|-------|--------|
| 1 | Billing | Publish meter definitions for agreed subset of P1 §3 table |
| 2 | WBI | Emit post-acceptance events with `idempotencyKey` per P1 §3.1 |
| 3 | Billing | Dedupe / aggregate / invoice line mapping |
| 4 | WBI | No emission on `DISPATCH_UNCERTAIN` until reconciliation confirms send (P1 recommendation) |

**Blocking:** Invoice-grade usage reporting and **paid** usage tiers remain **BLOCKED** until step 1 merges on `main`.

**Non-blocking:** Feature gating (BILL-02) and technical messaging (P3–P11).

---

## 5. BILL-04 — per-number commercial model

Technical multi-number (OD-WBI-001 B+) is **orthogonal** to commercial metering:

| Layer | WBI-P3+ responsibility | Billing / Owner responsibility |
|-------|------------------------|--------------------------------|
| **Technical** | `OrgWhatsAppPhoneNumber` (or equivalent), global unique `phone_number_id`, routing | — |
| **Commercial** | **WBI-OD-COMM-002/003/004** hybrid + unified customer tariff + per-number config (no numeric prices) | Pricebook configuration owned by Billing |

**WBI-OD-COMM-005:** customer billable events only after confirmed evidence — emission **WBI-P12**, dispatch evidence **WBI-P5**.

---

## 6. Parallel PR strategy (from P1, P2-confirmed)

```
Billing (meter schema)  ──┐
                          ├──► WBI-P12 emission (requires both)
Owner (commercial)      ──┘

WBI-P4 entitlement guards ──► independent track (no Stripe usage)
```

**Coordinator rule:** Do not block WBI-P4 merge on BILL-03; **do** block **WBI-RELEASE** production send if BILL-02 guards absent.

---

## 7. Explicit non-goals (repeated)

- WBI does **not** edit Stripe products, price book versions, or subscription lifecycle.
- WBI does **not** document EUR/USD amounts, rate cards, or placeholder unit prices.
- WBI does **not** use legacy `billing-legacy-backfill` inference as **runtime** gate (migration artifact only).

---

## 8. Evidence pointers

| Artifact | Role |
|----------|------|
| `backend/src/modules/billing/resolvers/entitlement-resolver.service.ts` | BILL-01 |
| `backend/src/modules/billing/entitlement-migration.registry.ts` | `addon.whatsapp` migration list |
| [`p2/CROSS_WORKSTREAM_DEPENDENCY_REGISTER_P2.md`](CROSS_WORKSTREAM_DEPENDENCY_REGISTER_P2.md) | §5 Billing rows |
| [`p2/PRODUCER_CONSUMER_HANDOFF_REGISTER.md`](PRODUCER_CONSUMER_HANDOFF_REGISTER.md) | H-BILL-ENT-v1, H-BILL-METER-v1 |