# PRS — security & compliance audit (P0)

**Production verification:** **NOT_EXECUTED** (read-only VPS). Repository behavior below is **CONFIRMED**.

## Authorization

| Control | Implementation | Finding |
|---------|----------------|---------|
| Platform role | `RolesGuard` + `@Roles('MASTER_ADMIN')` | PRS-F-024 positive |
| MFA step-up | `MasterAdminMfaGuard` + `STEP_UP_ACTION.MASTER_PLATFORM_SETTINGS` on all prospect routes | Strong for mutations; list/read also gated |
| Tenant isolation | Prospects table has **no** `organizationId` — platform-global catalog | By design for MA pre-customer pipeline; document in PRS-OD-008 |
| Default deny | Non–master-admin receives 403 via guards | Expected |
| Import/export auth | Same as other mutations — MFA + audit | OK at API layer; UI bypasses API today |

## Auditability

| Event | Mechanism |
|-------|-----------|
| CREATE/UPDATE/DELETE | `MasterCatalogAdminAuditService` → `MASTER_PROSPECT_CATALOG_MUTATION` |
| IMPORT | Aggregate `importCount` — no per-row PII in audit (PR4) |
| CONVERT | `targetOrganizationId` in metadata |
| Generic privileged audit | Skipped for instrumented routes per `master-admin-audit.policy.ts` |

**Gap:** UI mutations produce **no** audit events (local only).

## Personal data & GDPR

| Topic | Assessment |
|-------|------------|
| Data categories | Company + contact PII (name, email, phone, addresses when extended) |
| Lawful basis for processing | **Owner/legal decision required** for cold outreach vs research storage (PRS-OD-009) |
| Research provenance | **Not stored** today — high compliance gap for historical CSV import (PRS-F-009) |
| Minimization | DB stores core contact fields only |
| Retention / deletion | Soft-delete **not** implemented; hard delete API exists |
| Marketing contact eligibility | **Must not** equate research availability with consent to contact — no suppression flags (PRS-OD-010) |
| Data subject rights | No export/erasure workflow for prospects |
| Cross-border AI | **Not active** (no AI provider calls) |

## Import / export compliance

| Topic | Status |
|-------|--------|
| CSV download template | Not implemented |
| CSV upload to server | Not implemented in UI |
| Formula injection | Unmitigated for future CSV parser |
| Real lead data in git | **Prohibited** — P0 uses synthetic fixtures only |

## External AI transmission

**None today.** Future in-app enrichment requires DPIA-style review (PRS-OD-004).

## Unresolved decisions (legal / Owner)

1. PRS-OD-009 — Lawful basis and purpose limitation for stored prospect research  
2. PRS-OD-010 — Contact eligibility vs research record retention  
3. PRS-OD-011 — Retention period and deletion workflow  
4. PRS-OD-004 — Whether any automated enrichment may call external LLM APIs with PII  

## Security compliance audit complete?

**Repository slice:** **YES** (documented with gaps).  
**Production / legal sign-off:** **NO** — `NOT_EXECUTED` / pending Owner decisions.