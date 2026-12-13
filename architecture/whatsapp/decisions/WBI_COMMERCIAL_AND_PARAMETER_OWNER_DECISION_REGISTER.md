# WBI — Commercial and technical-parameter Owner decision register (binding)

| Field | Value |
|-------|-------|
| **Consolidation operation** | `SYNQDRIVE_WBI_P2_FINAL_OWNER_DECISION_CONSOLIDATION_AND_MASTER_PLAN_CERTIFICATION` |
| **Consolidation date** | 2026-12-13 |
| **Architectural Owner decisions (prior)** | OD-WBI-001 … OD-WBI-007 — **APPROVED** (unchanged) |
| **Commercial approvals** | **5 / 5** (this register) |
| **Technical parameters** | **2 / 2** (this register) |
| **Total Owner approvals (WBI)** | **14 / 14** |
| **Implementation authorized** | **NO** |
| **Numeric prices / quotas** | **NOT APPROVED** (policy only) |
| **Historical candidates** | [`../p2/COMMERCIAL_OWNER_DECISION_CANDIDATE_REGISTER.md`](../p2/COMMERCIAL_OWNER_DECISION_CANDIDATE_REGISTER.md) — **superseded as authority** |
| **Approval provenance** | [`../evidence/WBI_P2_OWNER_COMMERCIAL_PARAMETER_APPROVAL_EVIDENCE.md`](../evidence/WBI_P2_OWNER_COMMERCIAL_PARAMETER_APPROVAL_EVIDENCE.md) |

---

## WBI-OD-COMM-001 — Entitlement expiry / read-only grace (was WBI-OD-CAND-001)

| Field | Value |
|-------|-------|
| **Candidate ID** | WBI-OD-CAND-001 |
| **Owner selected** | **B+** — Read-only grace period (with binding conditions below) |
| **STATUS** | **APPROVED** |
| **Phases** | WBI-P4 (enforcement), WBI-P7 (projection read path), WBI-RELEASE (policy activation) |
| **Findings / OD** | WBI-P0-006; OD-WBI-002 |

**Binding requirements**

- On `addon.whatsapp` expiry or cancellation: **block** outbound WA messaging, automated outbound, and scheduled outbound dispatch immediately.
- **Recheck** entitlement at worker execution time.
- **Preserve** authorized read access to historical conversations per retention policies.
- **Permit** inbound receipt and compliant persistence during a **limited, compliance-approved transition** — not unlimited free messaging.
- **Preserve** export, credential revocation, disconnect, offboarding; tenant isolation + RBAC + audit.
- **Do not** block email, telephony, or unrelated CC channels.
- **Distinguish** commercial expiry, security suspension, legal restriction, provider revocation, org termination; security suspension remains **fail-closed** where required.
- **Duration** of transition: **not approved** — requires compliance/ops validation (see open values register).

---

## WBI-OD-COMM-002 — Hybrid Pricebook model (was WBI-OD-CAND-002)

| Field | Value |
|-------|-------|
| **Candidate ID** | WBI-OD-CAND-002 |
| **Owner selected** | **B+C** — Flexible hybrid commercial model |
| **STATUS** | **APPROVED** |
| **Phases** | WBI-P12; foreign: Billing / Pricebook authority |
| **Dependencies** | BILL-03 schema; OD-WBI-002 |

**Binding requirements**

- Billing/Pricebook supports configurable: monthly WA add-on base; included outbound allowances; additional message charges; included phone-number allowances; additional number charges.
- Inbound messages: operational analytics **yes**; **not customer-billable by default**.
- WBI **consumes** entitlements and emits **authorized usage evidence** only — **no** duplicate billing engine, pricing authority, or Stripe integration.
- **No** approved numeric prices, margins, quotas, or financial commitments in this decision.

---

## WBI-OD-COMM-003 — Unified customer message tariff (was WBI-OD-CAND-003)

| Field | Value |
|-------|-------|
| **Candidate ID** | WBI-OD-CAND-003 |
| **Owner selected** | **A** — Unified customer message tariff (**not** prior Coordinator OPTION B) |
| **STATUS** | **APPROVED** |
| **Phases** | WBI-P12; WBI-P6 (provider metadata only) |

**Binding requirements**

- Customer-billable outbound WA messages use **one** unified customer tariff / canonical commercial meter per Pricebook configuration.
- **No** mandatory customer-facing category-specific tariffs.
- **Internally** retain Meta/provider classification (marketing, utility, authentication, service/session, provider billing metadata, cost attribution).
- Provider cost classification ≠ customer pricing; category analytics allowed without separate customer invoice lines by default.
- Unified tariff applies only to messages **billable** under approved policy — do not auto-bill free, included, failed, or non-billable messages.

---

## WBI-OD-COMM-004 — Configurable phone-number commercial model (was WBI-OD-CAND-004)

| Field | Value |
|-------|-------|
| **Candidate ID** | WBI-OD-CAND-004 |
| **Owner selected** | **B+** |
| **STATUS** | **APPROVED** |
| **Phases** | WBI-P12; WBI-P3 (technical multi-number) |
| **OD** | OD-WBI-001 B+ |

**Binding requirements**

- Pricebook supports: included number allowance; charge per additional eligible number; max permitted numbers; commercial limits + entitlement rules.
- Commercial limits **must not** replace technical tenant-isolation invariants.
- Define canonical active-number billing semantics, activation/deactivation, duplicate prevention, reconciliation.
- **No** invented numeric allowances or prices.

---

## WBI-OD-COMM-005 — Evidence-based billable events (was WBI-OD-CAND-005)

| Field | Value |
|-------|-------|
| **Candidate ID** | WBI-OD-CAND-005 |
| **Owner selected** | **A+** |
| **STATUS** | **APPROVED** |
| **Phases** | WBI-P5 (dispatch evidence), WBI-P12 (customer billable event emission) |

**Binding requirements**

- Customer billing based **only** on **confirmed billable events** per Billing/Pricebook contracts.
- Distinguish: local intent; queue acceptance; provider API response; provider acceptance w/ evidence; delivery; read status; provider charge evidence; **customer billable event**.
- **Do not** bill: queued-only; failed; unconfirmed; `DISPATCH_UNCERTAIN`; duplicate logical message; retry of same logical message.
- HTTP 200 alone insufficient; reconciliation required; idempotent usage identities; correction/reversal when events invalidate.
- Provider acceptance ≠ delivery; **do not** invent final Billing event schema if BILL-03 producer contract unavailable.

---

## WBI-PARAM-002 — Webhook raw payload retention (minimization)

| Field | Value |
|-------|-------|
| **Parameter ID** | WBI-PARAM-002 |
| **Owner selected** | **MINIMIZATION** |
| **STATUS** | **APPROVED** |
| **Phases** | WBI-P4+ (storage jobs), WBI-P13 (compliance engineering), WBI-RELEASE (activation) |

**Binding requirements**

- Shortest technically and legally justified retention; purpose limitation; **not** the historical 90-day default as approved retention.
- Explicit purpose classification; compliance-approved configurable retention; automated deletion; redaction; restricted access; audited admin access.
- Separate policies for operational metadata, security evidence, commercial records; legal-hold where required; backups/derivatives follow obligations.
- CC conversation retention remains **CC authority** — separate from raw webhook payloads.
- **Exact durations**: compliance validation required before production; Owner minimization approval ≠ legal sign-off of specific days.

---

## WBI-PARAM-008 — Global credential fallback

| Field | Value |
|-------|-------|
| **Parameter ID** | WBI-PARAM-008 |
| **Owner selected** | **DISABLED** |
| **STATUS** | **APPROVED** |
| **Phases** | WBI-P4, WBI-P6, WBI-P3 migration |

**Binding requirements**

- Global Meta credential fallback **prohibited**; no legacy fallback window approved.
- Tenant-bound credential resolution; verified WABA/phone ownership; fail-closed on missing/invalid/ambiguous credentials; no cross-tenant fallback.
- Negative + cross-tenant regression tests required.
- Platform app credentials permitted for platform functions (verify, OAuth) — **never** bypass tenant authorization for tenant-scoped operations.

---

## Summary table

| ID | Type | Selection | Status |
|----|------|-----------|--------|
| WBI-OD-COMM-001 | Commercial | B+ grace | APPROVED |
| WBI-OD-COMM-002 | Commercial | B+C hybrid | APPROVED |
| WBI-OD-COMM-003 | Commercial | A unified tariff | APPROVED |
| WBI-OD-COMM-004 | Commercial | B+ numbers | APPROVED |
| WBI-OD-COMM-005 | Commercial | A+ evidence billing | APPROVED |
| WBI-PARAM-002 | Technical | Minimization | APPROVED |
| WBI-PARAM-008 | Technical | Disabled fallback | APPROVED |