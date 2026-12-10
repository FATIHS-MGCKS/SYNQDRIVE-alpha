# PRS — dependency matrix

Ownership per [MONOREPO_AGENT_GUARDRAILS.md](../platform-reorientation/MONOREPO_AGENT_GUARDRAILS.md): Prospects are **Rental-domain acquisition** data consumed by **Core** Master Admin shell; must not fork Organizations/IAM/Billing authorities.

## Module dependencies

| Module | Relationship | Contract today | Risk |
|--------|--------------|----------------|------|
| **Master Admin UI/UX** | Hosts `ProspectsView` | View union `?view=prospects` | UI not wired |
| **Platform Admin** | Dashboard `totalProspects` | `prisma.prospect.count()` | KPI/UI mismatch PRS-F-005 |
| **Organizations & Tenancy** | Conversion target | Direct `organization.create` in `ProspectsService` | **Bypasses** org authority PRS-F-011 |
| **Users & Invites** | Assignment (UI only) | None | Future FK to platform user |
| **Platform product catalog** | Post-conversion entitlements | None on convert | Orgs without product assignment |
| **Billing / Pricebook** | Commercial onboarding | None on convert | Parallel billing state |
| **Activity log** | Catalog semantic audit | PR4 hooks on API mutations | UI silent |
| **IAM / MFA** | `MASTER_PLATFORM_SETTINGS` step-up | Enforced on API | OK |
| **Internationalization** | Nav strings | Partial | View hardcoded |
| **Communication / marketing** | Outreach | **None** — must not auto-send | Compliance PRS-OD-010 |
| **AI platform** | Enrichment | **No** coupling | Stub UI only |
| **High Mobility** | — | **No** dependency | Boundary OK |
| **Physical Device Inventory** | — | **No** dependency | Boundary OK |

## Concurrent workstreams (do not interfere)

Verified from `architecture/platform-reorientation/PROGRESS_LEDGER.md` @ audit baseline:

| Workstream | Scope boundary vs PRS |
|------------|------------------------|
| **PDI-P0** (#2604 area) | Device inventory hardware — **no** prospect overlap |
| **HM-P2** | Provider transport — **no** prospect overlap |
| **MA-DASH-P2B*** | Dashboard status/cache — consumes `totalProspects` only; PRS must not change dashboard contracts without coordination |
| **USR-P3A*** | Users/invites provisioning — conversion must use org user flows later, not duplicate |
| **BILLING-PRICEBOOK** | Pricebook publish — independent; conversion must not create billing artifacts silently |
| **Organizations `AUDIT_IN_PROGRESS`** | Owns org create/lifecycle — **PRS convert must integrate here in P1** |

**CONCURRENT_WORKSTREAM_BOUNDARIES_VERIFIED:** `YES` (documentation-only PR; no code conflicts).

## Safe integration contracts (target P1)

1. **Prospect CRUD API** — extend only within `ProspectsModule` + Prisma migrations.  
2. **Conversion** — call Organizations application service; emit domain events; no parallel org tables.  
3. **Import** — versioned CSV schema; validation service; optional async job with audit trail.  
4. **Research payload** — JSON column or child table with schema version — avoid silent loss (PRS-F-009).