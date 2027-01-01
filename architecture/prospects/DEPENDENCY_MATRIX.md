# PRS — dependency matrix

Ownership per [MONOREPO_AGENT_GUARDRAILS.md](../platform-reorientation/MONOREPO_AGENT_GUARDRAILS.md): Prospects are **Rental-domain acquisition** data consumed by **Core** Master Admin shell; must not fork Organizations/IAM/Billing authorities.

## Module dependencies

| Module | Relationship | Contract today | Risk |
|--------|--------------|----------------|------|
| **Master Admin UI/UX** | Hosts `ProspectsView` | View union `?view=prospects` | UI not wired |
| **Platform Admin** | Dashboard `totalProspects` | `prisma.prospect.count()` | KPI/UI mismatch PRS-F-005 |
| **Organizations & Tenancy** | Conversion target (P7 saga) | **P3-011:** convert HTTP fail-closed `501` `PRS_CONVERSION_DEFERRED_P7` (no `organization.create` in prospects). **P7-001:** `ProspectConversionSagaService` consumes PRS-AF-004 `OrganizationsDuplicateCheckService` + `OrganizationsService.createWithAdmin` via port; advisory-lock create guard + `ProspectConversionAttempt` idempotency. **Remainder:** steps 5–8 + Supervisor race gate before enabling convert HTTP. | **Partial** PRS-F-011 — saga skeleton + duplicate API **ADDRESSED**; full convert still gated |
| **Users & Invites** | Assignment (UI only) | None | Future FK to platform user |
| **Platform product catalog** | Post-conversion entitlements | None on convert | Orgs without product assignment |
| **Billing / Pricebook** | Commercial onboarding | None on convert | Parallel billing state |
| **Activity log** | Catalog semantic audit | PR4 hooks on API mutations | UI silent |
| **IAM / MFA** | `MASTER_PLATFORM_SETTINGS` on all MA prospect mutations including convert (P3-006; per frozen P5-B2 Prospects row). Delegate operator step-up **deferred** (P3-005 F5 residual). | Enforced on `MASTER_ADMIN` API | OK |
| **Internationalization** | Nav strings | Partial | View hardcoded |
| **Communication / marketing** | Outreach | **None** — must not auto-send | Compliance PRS-OD-010 |
| **AI platform** | Enrichment | **No** coupling | Stub UI only |
| **High Mobility** | — | **No** dependency | Boundary OK |
| **Physical Device Inventory** | — | **No** dependency | Boundary OK |

## Concurrent workstreams (main @ 2026-12-11)

| Workstream | Classification vs PRS |
|------------|------------------------|
| **PDI-P1/P2** (Physical Device Inventory) | Read-only boundary — no schema overlap |
| **MA-DASH P3** (Master Dashboard read model) | **Stable integration** — `totalProspects` KPI; coordinate KPI definition changes |
| **Billing P6 pricebook** | **Read-only** for PRS P1 docs; conversion must call Billing authority later |
| **HM-P0** | No overlap |
| **Organizations `AUDIT_IN_PROGRESS`** | **Required coordination** — conversion orchestration (PRS-OD-007) |
| **IAM / Users & Invites** | **Permission & invite contracts** — no PRS-local auth |
| **AI platform (`backend/src/modules/ai`)** | **Shared file dependency** — PRS consumes `LlmGatewayService`; must not break fleet/chat consumers |
| **Scaling / DSRG** | Release ordering for migrations & deploy |

Coordination protocol: shared Prisma migrations via ordered P2 PRs; append-only platform ledger; IAM permission changes via IAM authority PR first.

**CONCURRENT_WORKSTREAM_BOUNDARIES_VERIFIED:** **YES** (P2 — see [`WRITE_SCOPE_AND_COORDINATION_MATRIX.md`](WRITE_SCOPE_AND_COORDINATION_MATRIX.md); `main` @ `b8cf17d8a` post-#2618).

**P2 master plan:** [`MASTER_IMPLEMENTATION_PLAN.md`](MASTER_IMPLEMENTATION_PLAN.md) — producer/consumer SHAs tracked per implementation unit.

## Safe integration contracts (target P1)

1. **Prospect CRUD API** — extend only within `ProspectsModule` + Prisma migrations.  
2. **Conversion** — call Organizations application service; emit domain events; no parallel org tables.  
3. **Import** — versioned CSV schema; validation service; optional async job with audit trail.  
4. **Research payload** — JSON column or child table with schema version — avoid silent loss (PRS-F-009).