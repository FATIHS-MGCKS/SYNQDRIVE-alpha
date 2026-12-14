# CBE P0 — Inventory closeout dispositions

Targeted reconciliation for previously `UNRESOLVED` rows. **No** edits to `architecture/whatsapp/WBI_AUTHORITY_BOUNDARY_MATRIX.md`.

## CBE-INV-0075 — `docs/billing/billing-current-state.md`

| Field | Determination |
|-------|----------------|
| Authority relevance | **Supporting / legacy code inventory** (Prompt 1/44-era). Describes four billing-related domains including Platform SaaS `Billing*` — still useful as **historical map**, not binding governance. |
| Canonical authority | `architecture/billing-saas/` (`contracts/`, `README.md`, `AUDIT_MANIFEST.md`). P1 baseline reconciliation (`P1_CONTRACT_BASELINE_RECONCILIATION_2026-12-07.md`) positions contracts over superseded UI/docs narratives. |
| Scope allocation | **`OTHER_EXISTING_AUTHORITY`** (billing-saas authority tree supersedes binding semantics) |
| Deep-audit owner | **SUB** — documentation hygiene & drift check (**HF-014**) |
| Material dependency | **NO** — no runtime router, guard, or migration reads this path; risk is **human misinterpretation** if cited as SSOT. |
| Authority conflict | **NON_MATERIAL** — parallel narrative; does not compete with admitted P3–P7 contracts. |
| Revalidation | **SUB** deep audit package **SUB-A06** / HF-014: verify agent/runbook pointers and retire or banner legacy doc if Owner directs (implementation out of scope until authorized). |

**CBE_INV_0075_DISPOSITION:** `ALLOCATED_OTHER_EXISTING_AUTHORITY__SUB_REVALIDATION_HF014`

## CBE-INV-0103 — `architecture/whatsapp/WBI_AUTHORITY_BOUNDARY_MATRIX.md`

| Field | Determination |
|-------|----------------|
| Authority relevance | **WhatsApp Business Integration (WBI)** boundary matrix. Billing appears only as **consumer context** (`addon.whatsapp`, entitlement enforcement TBD) — **not** a billing module authority document. |
| Responsible authority | **WhatsApp module** (`architecture/whatsapp/`). Central registry + `architecture/billing-saas/` remain **canonical for Billing (SynqDrive SaaS)** registry status (`AUDIT_IN_PROGRESS`). |
| Scope allocation | **`OUT_OF_SCOPE_WITH_JUSTIFICATION`** (WBI cross-reference; CBE does not expand WhatsApp scope) |
| Deep-audit owner | **NONE** for STI/SUB — optional future **WhatsApp** workstream doc reconcile |
| Material dependency | **NO** on billing runtime — WhatsApp enforcement point is explicitly **TBD** in matrix; billing code does not import this file. |
| Authority conflict | **DOCUMENTATION_ONLY** — matrix row states Billing **`AUTHORITY_ACTIVE` (in progress P7)** while registry lists Billing **`AUDIT_IN_PROGRESS`**. Does not alter Nest DI, guards, or Stripe flows. |
| Revalidation | Record **HF-010** for WBI maintainer; billing auditors **must use registry**, not WBI row, for lifecycle status. |

**CBE_INV_0103_DISPOSITION:** `ALLOCATED_OUT_OF_SCOPE__DOCUMENTATION_CONFLICT_HF010_NON_MATERIAL`

## Count impact

| Metric | Before closeout | After closeout |
|--------|-----------------|----------------|
| `UNRESOLVED` allocation | 2 | **0** |
| `INVENTORY_ITEMS_ALLOCATED` | 110 | **112** |