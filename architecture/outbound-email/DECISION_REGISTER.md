# EMI — Decision Register (authoritative)

**Historical P0 options:** preserved in `P0_OWNER_DECISION_PACKAGE.md` (no deletions).  
**Approval source:** Owner instruction `SYNQDRIVE_EMI_P1_TARGET_ARCHITECTURE_AND_ENTITLEMENTS` (2026-12-11, Europe/Berlin).  
**Approvals recorded below — not self-approved by agents.**

## Summary

| Status | Count |
|--------|------:|
| **APPROVED (Owner)** | 10 |
| **PENDING** | 0 |

---

## EMI-OD-001 — IAM transactional email transport

| Field | Value |
|-------|-------|
| **Status** | **APPROVED** — Option **A+ MODIFIED** |
| **Approved** | 2026-12-11 |
| **Binding requirements** | Integrate IAM transactional email into canonical **Outbound Email Authority**; platform sender identity; **no** parallel dispatch authority; **no** additional API keys; **no** dependency on customer add-ons; priority for security-critical email; truthful dispatch/delivery states; idempotency, controlled retries, audit; protect invitation and password-reset tokens; preserve IAM business/security authorities; complete IAM regression coverage; cross-workstream coordination (Users & Invites) |

---

## EMI-OD-002 — Platform vs organization sender separation

| Field | Value |
|-------|-------|
| **Status** | **APPROVED** — Option **A+ MODIFIED** |
| **Approved** | 2026-12-11 |
| **Binding requirements** | Strict separation: **SaaS billing** (SYNQDRIVE subscription/add-on) emails use **authorized platform senders only**; **organization rental** invoices/payment emails in active `CUSTOM_DOMAIN` mode use **authorized organization domains only**; no sender/branding/Reply-To mixing; preserve Billing and Payment Authorities; unified Outbound Email dispatch; apply EMI-OD-004 fail-closed |

---

## EMI-OD-003 — Multi-tenant domain strategy

| Field | Value |
|-------|-------|
| **Status** | **APPROVED** — Option **A+B MODIFIED** |
| **Approved** | 2026-12-11 |
| **Binding requirements** | Retain Resend Free for initial real custom-domain tests within capacity; implement **scalable** custom-domain architecture from start; **global canonical domain uniqueness**; transaction-safe domain ownership and capacity admission; platform email capacity priority; provider upgrades require explicit Owner approval; customer-owned domains remain first-class (SynqDrive subdomains not mandatory replacement); no extra infrastructure without justification |

---

## EMI-OD-004 — CUSTOM_DOMAIN fail-closed

| Field | Value |
|-------|-------|
| **Status** | **APPROVED** — Option **A+ MODIFIED** |
| **Approved** | 2026-12-11 |
| **Binding requirements** | No automatic platform sender fallback; Org Admin + Master Admin error visibility; controlled queue and bounded retries; domain reverification; event-specific message validity; idempotency and audit; revalidate entitlement, sender, suppression, validity before retry; Resend only still-valid messages after recovery; platform and IAM mail independent |

---

## EMI-OD-005 — Organization Email subscription add-on

| Field | Value |
|-------|-------|
| **Status** | **APPROVED** — Option **A+ MODIFIED** |
| **Approved** | 2026-12-11 |
| **Binding requirements** | Official subscription add-on; initial price EUR 0.00; use existing Product Catalog, Pricebook, Billing, Entitlement authorities; configurable future prices/quotas; usage accounting from first send; no parallel Billing/Stripe authority; no automatic extra charges; no silent conversion of free subs to paid; platform/IAM independent of add-on; mandatory Billing/Pricebook coordination; define zero-price lifecycle (activation, suspension, cancellation, future price transitions) |

---

## EMI-OD-006 — Usage metering and quotas

| Field | Value |
|-------|-------|
| **Status** | **APPROVED** — Option **C+ MODIFIED** |
| **Approved** | 2026-12-11 |
| **Binding requirements** | Hybrid usage authority: internal org-attributed accounting; reconcile to provider data when available; configurable global and per-org daily/monthly quotas; platform/IAM capacity reserve; atomic quota admission; warnings and controlled throttling; idempotent usage accounting; historical reporting; distinguish internal vs verified provider vs unavailable metrics; no fabricated provider metrics; no automatic provider upgrades/charges; preserve Billing/Pricebook authorities |

---

## EMI-OD-007 — Suppression authority

| Field | Value |
|-------|-------|
| **Status** | **APPROVED** — Option **A+ MODIFIED** |
| **Approved** | 2026-12-11 |
| **Binding requirements** | Canonical suppression: org-scoped recipient suppression + platform-wide reputation protection; all transactional categories; Svix-verified webhooks; hard/soft bounce distinction; complaint handling; controlled retries/idempotency; org-level send suspension; authorized audited suppression removal; no provider suppression bypass; elevated protection for platform/IAM mail |

---

## EMI-OD-008 — Master Admin EMC + Organization Communication Center

| Field | Value |
|-------|-------|
| **Status** | **APPROVED** — Option **A+ MODIFIED** + **Owner amendment** |
| **Approved** | 2026-12-11 |
| **Master Admin binding** | Preserve route **Integrations → Email → Resend**; expand to Email Infrastructure Management Center (overview, config, domains, org email, templates/branding, delivery/queue, usage/quotas, add-on/billing integration, reputation/suppression, webhooks, audit); design-system tab grouping; **no** API-key UI |
| **Organization Admin binding (amendment)** | **Communication Center → Channels → Email** is the **single canonical** org email management surface; **retire** competing **E-Mail & Versand** settings page after parity; preserve all functionality; no duplicate nav/persistence; no credential management in either surface |

---

## EMI-OD-009 — Credential model

| Field | Value |
|-------|-------|
| **Status** | **APPROVED** — Option **A+ MODIFIED BACKEND_ONLY** |
| **Approved** | 2026-12-11 |
| **Binding requirements** | Retain central `RESEND_API_KEY`; no mandatory key separation; backend/deploy-only credentials; no API-key tabs; no credential display in Master or Org UIs; no frontend credential writes; server-side authz, tenant isolation, audit, fail-closed; architect for future separation without mandatory split now; document residual shared full-access risk |

---

## EMI-OD-010 — Transactional scope

| Field | Value |
|-------|-------|
| **Status** | **APPROVED** — Option **A** |
| **Approved** | 2026-12-11 |
| **Binding requirements** | EMI = transactional email only; marketing/acquisition separate; no newsletters/campaigns/unsolicited prospect outreach via EMI; enforceable producer classification and admission boundaries |

---

## EMI-OWNER-PLAN-ADMISSION — Master plan implementation authorization

| Field | Value |
|-------|-------|
| **Status** | **RECORDED** — `EXPLICITLY_APPROVED_SUBJECT_TO_VERIFICATION` |
| **Source** | Owner operation `SYNQDRIVE_EMI_MASTER_PLAN_FINAL_OWNER_ADMISSION` (2026-12-12) |
| **Effective** | **After Owner merge** of Owner Plan Admission PR (`OWNER_PLAN_ADMISSION_RECORD.md`) |
| **Admitted plan anchor** | P2 merge `73d556ceb6f29f15513dd0c29c618700e2b0de00`; bundle SHA-256 `1bd8a2f01c9d10902706ecf88d6d5f73f2eb6fef29240784b8150c83c2e6e359` |
| **Authorized phases** | EMI-P3 through EMI-P8 (36 subphases per `PHASE_EXECUTION_MATRIX.md`) |
| **Autonomous implementation** | **YES after admission PR merge** |
| **Autonomous implementation merges** | **YES after admission PR merge** when eligibility conditions met |
| **Excluded** | Production deploy; live provider mutations (PV-G1/G2); paid provider upgrade; GA customer quota numbers without separate Owner approval |
| **Parameter policy** | `OWNER_PARAMETER_POLICY_RECORD.md` |