# WBI — Normative plan scope correction proposal (deferred)

| Field | Value |
|-------|-------|
| **Status** | **PROPOSED** — **NOT MERGED** — **NOT ACTIVE** |
| **Purpose** | Align certified `AUTONOMOUS_EXECUTION_SCOPE_MATRIX.md` cells with phase register + admission disposition |
| **Does not change** | Immutable bundle at `2eeb0393…` until separately certified + merged |

## WBI-SCOPE-001 — WBI-P7 Communication paths

| Path | Current matrix (certified) | Proposed cell |
|------|--------------------------|---------------|
| `backend/src/modules/communication/**` | **F** | **C** (MOI-coordinated) |
| `backend/src/modules/communication/adapters/whatsapp/**` | **F** | **C** |

**Authority until merged:** [`WBI_OWNER_PLAN_ADMISSION_RECORD.md`](WBI_OWNER_PLAN_ADMISSION_RECORD.md) effective write scope.

## WBI-SCOPE-002 — WBI-P5 Prisma outbox/dispatch

| Path | Current matrix (certified) | Proposed cell |
|------|--------------------------|---------------|
| `backend/prisma/schema.prisma` + `migrations/**` (WA outbox/dispatch only) | **F** | **A** (MOI-coordinated) |

**Constraint:** No unrelated schema drift; shared Prisma coordination mandatory.

## WBI-SCOPE-003 — VAI-02 foreign-gate wording

Clarify matrix §3 **VAI-02** row: “Calling **production enablement** / RELEASE” outside default register end-state — **not** exclusion of **WBI-P11** phase.

## Certification requirements (future PR)

1. Owner-approved correction operation (docs-only).  
2. Recompute normative bundle digest; update manifest + ledger.  
3. Independent review PASS; exact-HEAD CI.  
4. Do not retroactively alter admission pin without Owner amendment.