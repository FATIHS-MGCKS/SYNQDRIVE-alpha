# WBI P2 — Proposed autonomous admission record

| Field | Value |
|-------|-------|
| **Status** | **`PROPOSED`** — **NOT ACTIVE** |
| **Autonomous execution** | **`AUTONOMOUS_EXECUTION_ACTIVE=NO`** |
| **Merge authority** | **NOT GRANTED** by this document |
| **Operation (future)** | `SYNQDRIVE_WBI_P2_MASTER_IMPLEMENTATION_PLAN` |
| **Coordinator contract** | [`architecture/CURSOR_PROJECTS_COORDINATOR.md`](../../CURSOR_PROJECTS_COORDINATOR.md) V1 + V1.1 — applies **only after** Owner activates admission |
| **EUR boundary** | **EUR 0 additional** platform cost; no paid Meta BSP; live Meta tests gated per matrix |

> **Effective authorization:** WBI-P2 **implementation** (code, migrations, production webhook, autonomous merge) activates **only** after a **separate Owner operation** merges an **active** admission record to `main` with `AUTONOMOUS_EXECUTION_ACTIVE=YES` and explicit merge matrix rows. **This file is a conditional template — not that activation.**

## 1. Purpose

Pre-position §2.1-style admission fields for a **future** Owner decision to admit WBI-P2 execution under Cursor Projects governance, without granting any authority today.

## 2. Preconditions (all required before activation)

| # | Precondition | Evidence |
|---|--------------|----------|
| 1 | WBI-P1 target architecture **MERGED** on `main` | [`evidence/WBI_P1_COMPLETION_EVIDENCE.md`](../evidence/WBI_P1_COMPLETION_EVIDENCE.md) |
| 2 | P2 Master Implementation Plan bundle **MERGED** (this `p2/` pack + any future plan index) | Ledger row (future) |
| 3 | Communication Center producer contract **VERIFIED** (minimum outbound + inbound projection v1) | CC authority evidence |
| 4 | `addon.whatsapp` enforcement design **VERIFIED** on agreed paths | Billing authority |
| 5 | VAI handoff ≥ **PROPOSED** if calling scope intersects | VAI authority |
| 6 | Owner Decision Register OD-WBI-001…007 remain **APPROVED** | [`decisions/WBI_OWNER_DECISION_REGISTER.md`](../decisions/WBI_OWNER_DECISION_REGISTER.md) |
| 7 | Independent plan review (when mandated by Owner) | Future evidence file |
| 8 | **Explicit Owner merge authorization** text for autonomous P2 phases | Owner message / OD record |

## 3. §2.1 admission fields (template — unfilled)

| Field | Proposed value |
|-------|----------------|
| Repository | `FATIHS-MGCKS/SYNQDRIVE-alpha` |
| Plan branch | `cursor/wbi-p2-master-implementation-plan-9201` (or successor) |
| Canonical plan paths | `architecture/whatsapp/p2/*.md` + future `MASTER_IMPLEMENTATION_PLAN.md` if added |
| Admitted immutable plan SHA | `TBD` — 40-char pin at Owner approval |
| Objective | Implement P1 target architecture phases P2-1…P2-8 per registers |
| Non-goals | BSP primary; LLM in WBI core; production deploy without DSRG; `AUTHORITY_ACTIVE` without Production audit; Meta account automation from CI |
| Owner decisions | OD-WBI-001…007 (binding); new ODs require separate approval |
| Mandatory gates | Exact-head CI; [`VERIFICATION_AND_REGRESSION_MATRIX.md`](VERIFICATION_AND_REGRESSION_MATRIX.md); [`SECURITY_AND_COMPLIANCE_GATE_REGISTER.md`](SECURITY_AND_COMPLIANCE_GATE_REGISTER.md); registry validators |
| Production authorization | **NOT GRANTED** in default matrix — separate Owner deploy per phase/train |

## 4. Proposed autonomous merge matrix (inactive)

| Phase / train | Proposed authorization | **Current status** |
|---------------|------------------------|-------------------|
| P2-1 Gateway | `AUTONOMOUS_IMPLEMENTATION_AND_MERGE_AFTER_ALL_GATES` | **DENIED** |
| P2-2 Entitlement | Same | **DENIED** |
| P2-3 Outbox | Same | **DENIED** |
| P2-4 Migration | Same + Owner DB migration ack | **DENIED** |
| P2-5 CC | Same | **DENIED** |
| P2-6 Automation | Same | **DENIED** |
| P2-7 Meta depth | Same; live Meta jobs manual schedule | **DENIED** |
| P2-8 AI attach | Same | **DENIED** |
| **RELEASE / RT-*** | `SEPARATE_OWNER_GATE` (flags + Meta) | **DENIED** |
| **PRODUCTION_VERIFIED** | `SEPARATE_OWNER_ATTESTATION` | **DENIED** |

## 5. Post-activation state machine (future)

When Owner merges an **active** replacement of this record:

1. Set `Status` → `ADMITTED`
2. Set `AUTONOMOUS_EXECUTION_ACTIVE` → `YES` only for phases explicitly listed in Owner-approved matrix
3. Coordinator **may** start bounded WBI-P2 workstreams — **not** before step 1–2 on `main`
4. **`PRODUCTION_RELEASE`**, **`AUTHORITY_ACTIVE`**, and **live Meta M-08** remain **`NOT_GRANTED`** unless separately listed

| Field | Today (this branch) | After future Owner activation |
|-------|---------------------|------------------------------|
| `ADMISSION_RECORD_STATUS` | **`PROPOSED`** | `ADMITTED` |
| `AUTONOMOUS_EXECUTION_ACTIVE` | **NO** | Per Owner matrix |
| `PRODUCT_IMPLEMENTATION` | **NOT_GRANTED** | **AUTHORIZED** within admitted units only |
| `PRODUCTION_RELEASE` | **NOT_GRANTED** | **NOT_GRANTED** unless Owner adds |

## 6. Explicit denials (remain until Owner changes)

| Admission | Status |
|-----------|--------|
| Autonomous merge of **this** proposed record | **PROHIBITED** — Owner merge only when activating |
| P2 implementation on `main` without admission | **PROHIBITED** |
| Production webhook URL change without SEC-G-02 + M-08 | **PROHIBITED** |
| Central registry → `AUTHORITY_ACTIVE` | **NOT_GRANTED** (WBI stays `AUDIT_IN_PROGRESS`) |
| Tech Provider / credit line activation | **NOT_GRANTED** |
| Paid third-party messaging providers | **NOT_GRANTED** |

## 7. Normative bundle index (P2 documentation)

| Document | Role |
|----------|------|
| [`DATA_MIGRATION_AND_CUTOVER_PLAN.md`](DATA_MIGRATION_AND_CUTOVER_PLAN.md) | Data + webhook cutover |
| [`VERIFICATION_AND_REGRESSION_MATRIX.md`](VERIFICATION_AND_REGRESSION_MATRIX.md) | Test layers |
| [`SECURITY_AND_COMPLIANCE_GATE_REGISTER.md`](SECURITY_AND_COMPLIANCE_GATE_REGISTER.md) | Fail-closed gates |
| [`META_EXTERNAL_READINESS_REGISTER.md`](META_EXTERNAL_READINESS_REGISTER.md) | Meta account |
| [`CONTROLLED_RELEASE_PLAN.md`](CONTROLLED_RELEASE_PLAN.md) | RELEASE + flags |
| [`../p1/TARGET_ARCHITECTURE.md`](../p1/TARGET_ARCHITECTURE.md) | Technical target |

## 8. Evidence (on activation only)

Future: `architecture/whatsapp/evidence/WBI_P2_OWNER_ADMISSION_EVIDENCE.md` with Owner attestation, plan SHA, and digest procedure if required.

---

**Summary:** This record is **conditional** and **inactive**. Merging the P2 documentation pack **does not** set `AUTONOMOUS_EXECUTION_ACTIVE=YES` and **does not** authorize implementation, autonomous merge, production deploy, or Meta production webhooks.