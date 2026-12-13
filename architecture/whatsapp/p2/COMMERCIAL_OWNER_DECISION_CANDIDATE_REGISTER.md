# WBI P2 — Commercial Owner Decision Candidate Register

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P2_MASTER_IMPLEMENTATION_PLAN_AND_TERMINAL_CERTIFICATION` |
| **Phase** | P2 — **candidates only** |
| **Binding Owner decisions** | OD-WBI-001 … OD-WBI-007 **APPROVED** — [`decisions/WBI_OWNER_DECISION_REGISTER.md`](../decisions/WBI_OWNER_DECISION_REGISTER.md) |
| **Status** | **SUPERSEDED** — binding approvals in [`decisions/WBI_COMMERCIAL_AND_PARAMETER_OWNER_DECISION_REGISTER.md`](../decisions/WBI_COMMERCIAL_AND_PARAMETER_OWNER_DECISION_REGISTER.md) (2026-12-13) |

**Scope:** **Material commercial policy** still open after P0/P1 binding decisions. Operational/tunable values belong in [`TECHNICAL_PARAMETER_REGISTER_P2.md`](TECHNICAL_PARAMETER_REGISTER_P2.md).

**Format:** Historical OD-style candidates — **superseded** by [`../decisions/WBI_COMMERCIAL_AND_PARAMETER_OWNER_DECISION_REGISTER.md`](../decisions/WBI_COMMERCIAL_AND_PARAMETER_OWNER_DECISION_REGISTER.md). Meter emission phase: **WBI-P12** (not WBI-P6).

---

## WBI-OD-CAND-001 — Entitlement expiry mid-conversation behavior

| Field | Content |
|-------|---------|
| **Problem** | OD-WBI-002 requires defined behavior when `addon.whatsapp` ends during active threads |
| **Option A — Hard off** | Inbound ack+quarantine or no projection; outbound blocked; operator read per retention |
| **Option B — Grace read-only** | Persist inbound; block sends; allow read |
| **Option C — Inbound-only compliance** | Persist for legal hold; block outbound; read allowed |
| **P1 recommendation** | **A** as implementation default until Owner selects |
| **Blocks** | Production policy consistency for **WBI-RELEASE** (not P4 guard skeleton) |
| **Authorities** | Billing lifecycle states, Legal/compliance, WBI + CC |
| **Predecessors** | OD-WBI-002 (approved); BILL-02 enforcement design |

---

## WBI-OD-CAND-002 — Primary pricing model (addon vs usage)

| Field | Content |
|-------|---------|
| **Problem** | Whether WhatsApp revenue is flat addon, per-message, per-number, or hybrid |
| **Option A** | Flat `addon.whatsapp` only (gate without usage meters) |
| **Option B** | Addon gate + outbound session/template meters |
| **Option C** | Per active number monthly meter + addon |
| **Option D** | Inbound meter (billable received messages) |
| **P1 default stance** | Addon gate + **optional** usage meters (not inbound by default) |
| **Blocks** | **BILL-03** registration scope and **WBI-P12** emission set |
| **Authorities** | Billing / Pricebook, Owner commercial |
| **Predecessors** | BILL-04; OD-WBI-001 B+ (number inventory) |

**Explicit exclusion:** This candidate does **not** approve numeric prices — only **model shape**.

---

## WBI-OD-CAND-003 — Template category commercial alignment

| Field | Content |
|-------|---------|
| **Problem** | Meta template categories (marketing/utility/authentication) may imply different commercial treatment |
| **Option A** | Single meter for all template sends |
| **Option B** | Split meters by Meta category |
| **Option C** | Marketing templates require separate addon or cap |
| **P1 stance** | **OPEN** — [`p1/BILLING_USAGE_CONTRACT.md`](../p1/BILLING_USAGE_CONTRACT.md) §3 |
| **Blocks** | Meter key design in **WBI-P12** if split required |
| **Authorities** | Billing, Owner commercial, WBI template sync |

---

## WBI-OD-CAND-004 — Multi-number commercial increment

| Field | Content |
|-------|---------|
| **Problem** | OD-WBI-001 B+ allows many numbers per org; commercial charge per number unspecified |
| **Option A** | Single addon covers N numbers (N capped by policy parameter) |
| **Option B** | Base addon + per-number meter (`whatsapp.number.active`) |
| **Option C** | Tiered packs (1 / 5 / unlimited) as catalog products |
| **Blocks** | **BILL-04** closure and Master Admin commercial copy |
| **Authorities** | Billing catalog, Owner |
| **Predecessors** | OD-WBI-001 B+ (technical model in WBI-P3) |

---

## WBI-OD-CAND-005 — Billable dispatch uncertainty

| Field | Content |
|-------|---------|
| **Problem** | Whether to meter jobs in `DISPATCH_UNCERTAIN` / retry-before-ack states |
| **Option A** | Never bill until reconciliation confirms provider acceptance |
| **Option B** | Bill on enqueue (higher revenue risk on failures) |
| **Option C** | Bill on HTTP 200 only (misaligned with async worker truth) |
| **P1 recommendation** | **A** |
| **Blocks** | **WBI-P12** meter emission rules + Billing dispute policy |
| **Authorities** | WBI outbound reliability (OD-WBI-007), Billing |

---

## Summary table

| ID | Topic | Blocks phase / gate | Self-approved? |
|----|-------|---------------------|----------------|
| WBI-OD-CAND-001 | Entitlement expiry mode | WBI-RELEASE policy | **NO** |
| WBI-OD-CAND-002 | Pricing model shape | WBI-P12 / BILL-03 | **NO** |
| WBI-OD-CAND-003 | Template category metering | WBI-P12 | **NO** |
| WBI-OD-CAND-004 | Per-number commercial | BILL-04 | **NO** |
| WBI-OD-CAND-005 | Uncertain dispatch billing | WBI-P12 | **NO** |

---

## Non-candidates (intentionally excluded)

| Topic | Where handled |
|-------|----------------|
| Graph API version, retention days, retry counts | [`TECHNICAL_PARAMETER_REGISTER_P2.md`](TECHNICAL_PARAMETER_REGISTER_P2.md) |
| OD-WBI-001–007 strategic architecture | [`decisions/WBI_OWNER_DECISION_REGISTER.md`](../decisions/WBI_OWNER_DECISION_REGISTER.md) |
| Meta BSP / paid credit line | OD-WBI-003 — separate approval if pursued |
| Mistral / LLM pricing | AI Platform — not WBI commercial scope |

---

## Approval workflow (future)

1. Owner records selected options in a **new** binding register row or Billing joint decision record — **not** by merging this P2 PR alone.
2. Billing publishes catalog/meter artifacts before implementation claims **commercial readiness**.
3. Append evidence to `architecture/whatsapp/evidence/` and [`research/CHANGE_LEDGER.md`](../research/CHANGE_LEDGER.md).