# WBI — Owner decision register (binding)

| Field | Value |
|-------|-------|
| **Consolidation operation** | `SYNQDRIVE_WBI_P0_FINAL_OWNER_DECISION_CONSOLIDATION_AND_TERMINAL_CERTIFICATION` |
| **Consolidation date** | 2026-12-12 |
| **Owner decisions approved** | **7 / 7** (`OD-WBI-001` … `OD-WBI-007`) |
| **Owner decisions pending** | **0** |
| **Implementation authorized** | **NO** (target-architecture binding only) |
| **P1 admission** | **NOT AUTHORIZED** by this register |
| **Historical P0 recommendations** | [`../WBI_OWNER_DECISION_CANDIDATES.md`](../WBI_OWNER_DECISION_CANDIDATES.md) — **superseded** |

**Authority:** Approved rows are **binding target requirements** for future **Owner-admitted** WBI architecture phases. They **do not** authorize runtime changes, schema migrations, Meta account mutation, paid provider contracts, production access, or autonomous merge.

**Approval evidence:** [`../evidence/WBI_P0_OWNER_APPROVAL_EVIDENCE.md`](../evidence/WBI_P0_OWNER_APPROVAL_EVIDENCE.md)

**Coverage matrix:** [`../evidence/WBI_P0_OWNER_DECISION_COVERAGE_MATRIX.md`](../evidence/WBI_P0_OWNER_DECISION_COVERAGE_MATRIX.md)

---

## OD-WBI-001 — Multi-Number / Multi-WABA Tenancy

| Field | Value |
|-------|-------|
| **P0 options offered** | (A) Single number per org (B) Multi-number child table (C) Platform-shared number pool |
| **P0 recommendation** | **B** (A interim unique constraint) |
| **Owner selected** | **B+** (modified) |
| **STATUS** | **APPROVED** |
| **Findings** | WBI-P0-004, WBI-P0-008, WBI-P0-009 |
| **Capabilities** | CAP-05, CAP-11, CAP-20, CAP-21 |
| **Authorities** | Organizations, Billing (per-number commercial), Communication Center (filter by number/account) |
| **P1+ feasibility** | Migration from single `OrgWhatsAppConfig`; global unique active `phone_number_id` |

**Binding Owner requirements**

- Multiple WhatsApp Business Accounts per organization where Meta permits.
- Multiple WhatsApp phone numbers per organization; organization-owned identities.
- Independent number configuration, lifecycle, permissions, routing, and CC filtering by number/account.
- **Globally unambiguous** active ownership of each Meta phone number identity; **deterministic** tenant resolution.
- Explicit ownership transfer and offboarding lifecycle; migration from single-config-per-org model.
- A Meta phone number must **never** resolve to multiple active tenants.
- Unknown, inconsistent, or ambiguous identities **fail closed**.
- **No** shared cross-tenant number pool as approved target model.
- Interim single-number compatibility must preserve tenant isolation and must not become competing permanent authority.

---

## OD-WBI-002 — Add-on and RBAC Enforcement

| Field | Value |
|-------|-------|
| **P0 options** | (A) Full route guard (B) Soft gate (C) Billing-only |
| **P0 recommendation** | **A** (+ read-only diagnostics) |
| **Owner selected** | **A+** (modified) |
| **STATUS** | **APPROVED** |
| **Findings** | WBI-P0-006, WBI-P0-022, WBI-P0-023 |
| **Capabilities** | CAP-14, CAP-13 |
| **Authorities** | Billing/Pricebook (`addon.whatsapp`), IAM, Organizations — **consume**; **no** duplicate entitlement authority |
| **Handoffs** | Entitlement resolver → WBI guards; Master Admin vs Org Admin separation |

**Binding Owner requirements**

- Canonical `addon.whatsapp` enforced at **runtime** in future implementation.
- Organization entitlement verification; server-side authorization; tenant-scoped RBAC; Master Admin vs Organization Admin separation.
- Explicit authorization of outbound operations; entitlement for automated dispatch, workers, and scheduled operations.
- Safe handling of entitlement expiration, suspension, cancellation, disconnect, and offboarding (define historical access, read-only diagnostics, compliance ops, inbound events during suspension, reconciliation/retention separately).
- **Do not** block unrelated Communication Center channels when WhatsApp is disabled (email, telephony, in-app remain independent).

---

## OD-WBI-003 — Direct Meta Cloud API and Tech Provider Readiness

| Field | Value |
|-------|-------|
| **P0 options** | (A) Direct Cloud API + Embedded Signup (B) Tech Provider / credit line (C) Official BSP |
| **P0 recommendation** | **A** short term; evaluate **B** |
| **Owner selected** | **A+B** (modified) |
| **STATUS** | **APPROVED** |
| **Findings** | WBI-P0-007, WBI-P0-002, WBI-P0-012 |
| **Capabilities** | CAP-01, CAP-06, CAP-07, CAP-27, CAP-28, CAP-47, CAP-48 |
| **Authorities** | WBI provider module; platform ops for Meta app credentials |
| **Constraints** | **No** mandatory BSP; **no** paid contracts/credit lines/account mutations in P0; **no** unverified eligibility as confirmed |

**Binding Owner requirements**

- Target provider strategy: **direct** official Meta infrastructure (WhatsApp Business Platform Cloud API, Graph API, Business Management API).
- Architectural coverage: Embedded Signup, multi-tenant credential custody, business verification, App Review / Advanced Access, Tech Provider qualification/onboarding **readiness**, Business App Coexistence where supported, official Meta **development/admin MCP** (distinct from production messaging runtime — **Meta MCP not required** for production traffic).
- API versioning and provider lifecycle management; verify capabilities against **current** primary-source Meta documentation in applicable phases.
- Alternate official BSP only as **documented option** requiring **separate Owner approval** before adoption.

---

## OD-WBI-004 — Manual First, Optional Rule-Based Automation

| Field | Value |
|-------|-------|
| **P0 options** | (A) Default OFF (B) Default SUGGEST_ONLY (C) Default AUTO_SIMPLE |
| **P0 recommendation** | **A** |
| **Owner selected** | **A+** (modified) |
| **STATUS** | **APPROVED** |
| **Findings** | WBI-P0-025, WBI-P0-026; CAP-24, CAP-25 |
| **Capabilities** | CAP-23, CAP-24, CAP-25, CAP-42 |
| **Authorities** | Future Mistral AI Intelligence Center (**separate**); WBI retains deterministic transport/policy |
| **AI couplings** | 16 structural/rule-based (`WhatsAppAi*` inventory) — **retain in P0**; classify rename/migrate in future design |

**Binding Owner requirements**

- WhatsApp **independent** of Mistral and external LLMs; default automated-response mode **OFF**.
- Distinguish: manual employee-operated; explicitly enabled rule-based automation; deterministic templates/quick actions; future AI-assisted; future autonomous AI.
- Retain valuable deterministic functionality; classify `WhatsAppAi*` for retention, renaming, decoupling, migration, or deprecation in **target architecture design** — **do not remove** in P0.
- **No** confusing deterministic rules with generative AI; **no** automatic customer responses without explicit org configuration and messaging policy.
- Future Mistral AI Intelligence Center remains separate workstream/authority.

---

## OD-WBI-005 — Controlled Communication Center Migration

| Field | Value |
|-------|-------|
| **P0 options** | (A) Projection default on (B) Opt-in until CC gate (C) Dual-write indefinitely |
| **P0 recommendation** | **B** then **A** |
| **Owner selected** | **B→A** (modified) |
| **STATUS** | **APPROVED** |
| **Findings** | WBI-P0-026; projection config |
| **Capabilities** | CAP-20, CAP-22, CAP-45, CAP-46 |
| **Handoffs** | WBI → Communication Center producer contract; CC canonical persistence |

**Binding Owner requirements**

- Communication Center = **canonical** shared conversation and operator inbox authority.
- WBI retains WhatsApp-specific transport, provider integration, and channel semantics.
- Controlled feature-flag transition; canonical conversation identity; tenant-scoped message persistence; safe migration of legacy WhatsApp conversations; reconciliation of message/delivery state; regression protection; explicit cutover criteria; rollback/recovery.
- Projection **gated** until CC producer contract and production readiness satisfied; after certification, **default** canonical integration for eligible organizations.
- **No** permanent competing inbox authorities; **no** uncontrolled dual-write or duplicate conversation ownership.
- Coordinate foreign authority changes via explicit producer-consumer handoffs.

---

## OD-WBI-006 — Central Webhook Gateway

| Field | Value |
|-------|-------|
| **P0 options** | (A) Global verify endpoint (B) Per-org signed URLs (C) Keep `phone_number_id` query verify |
| **P0 recommendation** | **A** or **B** — not **C** |
| **Owner selected** | **A+** (modified — central gateway architecture) |
| **STATUS** | **APPROVED** |
| **Findings** | WBI-P0-003, WBI-P0-004, WBI-P0-009, WBI-P0-013, WBI-P0-030 |
| **Capabilities** | CAP-11, CAP-39, CAP-40, CAP-49 |
| **Security** | Fail-closed tenant routing; quarantine unknown events |

**Binding Owner requirements**

- Centrally managed Meta webhook ingress: Meta-compatible callback verification; cryptographic signature verification; secure verification token/secret management; app-level credential/signature context where applicable.
- Deterministic routing from **verified** Meta account and phone number identities; tenant ownership validation; deduplication; replay protection; durable acceptance before ACK; quarantine for unknown/invalid/ambiguous events; audited recovery/diagnostics.
- **Never** trust arbitrary org ID, slug, or unverified caller tenant identifiers.
- **Never** silently fall back to another tenant or shared credentials.
- Remediate existing `phone_number_id` query-dependent verification per official Meta requirements in future implementation.

---

## OD-WBI-007 — Resilient Messaging Infrastructure

| Field | Value |
|-------|-------|
| **P0 options** | (A) BullMQ pipelines (B) Operator replay only (C) Status quo |
| **P0 recommendation** | **A** + **B** minimum |
| **Owner selected** | **A+B+** (modified) |
| **STATUS** | **APPROVED** |
| **Findings** | WBI-P0-001, WBI-P0-005, WBI-P0-013, WBI-P0-015, WBI-P0-016 |
| **Capabilities** | CAP-41, CAP-50, CAP-18, CAP-40 |
| **Infrastructure** | Prefer existing PostgreSQL, Redis, BullMQ; new VPS/paid services require separate Owner authorization |

**Binding Owner requirements**

- Durable asynchronous messaging: Postgres-backed event/dispatch persistence; transactional outbox where required; Redis/BullMQ workers; idempotent inbound/outbound; controlled retries/backoff; rate-limit handling; DLQ or equivalent; RBAC-protected tenant-scoped operator replay; provider status reconciliation; delivery/read handling; duplicate and out-of-order handling; multi-replica safety; observable states; audit trails and recovery procedures.
- Local HTTP success ≠ confirmed provider delivery; no provider-accepted state without evidence; uncertain outcomes → explicit reconciliation; no blind resend when acceptance uncertain.

---

## Summary

| ID | Short title | Owner option | STATUS |
|----|-------------|--------------|--------|
| OD-WBI-001 | Multi-number / multi-WABA | B+ | **APPROVED** |
| OD-WBI-002 | `addon.whatsapp` + RBAC | A+ | **APPROVED** |
| OD-WBI-003 | Direct Meta + Tech Provider readiness | A+B | **APPROVED** |
| OD-WBI-004 | Manual first / automation policy | A+ | **APPROVED** |
| OD-WBI-005 | CC migration | B→A | **APPROVED** |
| OD-WBI-006 | Central webhook gateway | A+ | **APPROVED** |
| OD-WBI-007 | Resilient async messaging | A+B+ | **APPROVED** |

**Pending:** **0** among OD-WBI-001–007.