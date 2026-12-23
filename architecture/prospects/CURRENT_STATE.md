# Prospects & Acquisition Center — current state

**Epistemic:** repository-inspected `CONFIRMED` · Production runtime `UNKNOWN` (read-only VPS audit **NOT_EXECUTED**)

**Baseline:** `ae68a7f51713c54e210d448df42cfca48fcb8c0a`

## Executive summary

The product presents a **fully featured Master Admin “Prospects / Acquisition center” UI** (`ProspectsView.tsx`), but that surface is a **client-only prototype**: it does not call `api.prospects`, does not parse uploaded files, and seeds demo rows only after mock import/enrich actions.

In parallel, the backend exposes a **real Master Admin REST API** and **`prospects` Postgres table** with CRUD, JSON batch `import`, `convert` → `organization` creation, MFA step-up, and catalog semantic audit — **not wired to the frontend**.

Owner observations **OWNER-OBS-01..04** are **reproduced and explained** in [FINDINGS_REGISTER.md](FINDINGS_REGISTER.md) — see **Owner observation traceability** table (OBS-01→F-002; OBS-02→F-003; OBS-03→F-004; OBS-04→F-005 with F-001 root cause).

## Product surface

| Item | Evidence |
|------|----------|
| Nav label (9 locales) | `master.nav.prospects` — e.g. DE “Akquise Center”, EN “Acquisition center” |
| Route | Master SPA `?view=prospects` ([`master-nav-url.ts`](../../frontend/src/master/navigation/master-nav-url.ts)) |
| View component | [`ProspectsView.tsx`](../../frontend/src/master/components/ProspectsView.tsx) — single-page table/map + `DetailDrawer` (no dedicated detail URL) |
| Page title (UI) | Hardcoded English `"Prospects"` in `MasterPageHeader` (not `master.nav.prospects`) |
| Dashboard KPI | [`platform-dashboard.service.ts`](../../backend/src/modules/platform-admin/platform-dashboard.service.ts) counts `prisma.prospect.count()` — **can be non-zero while UI list stays empty** |

## Backend surface

| Item | Evidence |
|------|----------|
| Module | [`prospects.module.ts`](../../backend/src/modules/prospects/prospects.module.ts) registered in [`app.module.ts`](../../backend/src/app.module.ts) |
| Controller | `GET/POST/PATCH/DELETE /api/v1/admin/prospects`, `POST .../import`, `POST .../:id/convert`, `GET .../:id/activity`, `GET .../:id/contacts` |
| Guards | `MasterProspectsPermissionGuard` + `MasterAdminMfaGuard` (per-mutation step-up: catalog `MASTER_PLATFORM_SETTINGS`, convert `MASTER_ORGANIZATION`; reads no step-up) + `MasterProspectsDelegateMfaGuard` (`IAM_MFA_MASTER_PROSPECTS_DELEGATE_ENABLED`, default off) |
| Persistence | [`Prospect` model](../../backend/prisma/schema.prisma) — legacy flat CRM columns **retained**; M1 (P3-001) + **M2 backfill (P3-002)** + **DTO layer (P3-003)** under `backend/src/modules/prospects/dto/*` (list/detail/write validation + CRM guards). **P3-004** wires controller/service to DTOs (`listAdmin`, detail aggregate, CRUD + import); DELETE remains hard-delete vs API_CONTRACT archive (schema follow-up). |
| Seed | [`seed.ts`](../../backend/prisma/seed.ts) — master admin data **empty** for prospects |
| Tests | [`prospects-catalog-admin-audit.http-security.spec.ts`](../../backend/src/modules/prospects/prospects-catalog-admin-audit.http-security.spec.ts) — audit on CREATE/IMPORT/CONVERT only (4/4 PASS local) |

## Contract drift (high level)

| Dimension | Frontend (`ProspectsView`) | Backend (`Prospect` / API) |
|-----------|---------------------------|---------------------------|
| Data source | `useState([])` only | Postgres via REST |
| Status values | 8 UI labels (`New`, `Enriched`, …) | Enum `NEW`, `CONTACTED`, `QUALIFIED`, `NEGOTIATION`, `CONVERTED`, `LOST` |
| Business type | Free-text select (“Taxi Company”, …) | Enum `RENTAL`, `FLEET`, `TAXI`, `LOGISTICS`, `OTHER` |
| Import | Mock filename + demo rows | JSON array `ProspectCreateInput[]` — **no CSV** |
| AI enrichment | `setTimeout` + toast | **Not implemented** |
| Conversion | Toast + local status | Creates `Organization` via Prisma; sets `convertedOrgId` |
| Pagination | N/A (in-memory) | `PaginatedResult` from `findAll` |
| API client | **Unused** | [`api.prospects`](../../frontend/src/lib/api.ts) — missing `import` method |

## Acquisition lifecycle (as implemented)

| Capability | Frontend | Backend |
|------------|----------|---------|
| Lifecycle stages | Rich UI labels | Narrow enum |
| Lead scoring | None | None |
| Activities / notes | In-memory arrays | Single `notes` text; `lastContactedAt` |
| Tasks / reminders | `nextAction` string (UI only) | None |
| Assignment | `assignedTo` (UI only) | None |
| Suppression / lost reasons | UI “Not Interested” | `LOST` status only |
| Duplicate prevention | Import preview fiction | None on import |
| Conversion | UI toast points to Organizations | Direct `organization.create` |

## P0 verdict

**Not ready** as canonical acquisition authority. P1 must **either** wire frontend to backend **or** explicitly demote UI mock and rebuild against target contracts.

**Owner strategic decisions:** **20/20 APPROVED** (2026-12-11) — see [decisions/DECISION_REGISTER.md](decisions/DECISION_REGISTER.md). Open **parameters**, legal gates, and P2 implementation remain **not granted**.