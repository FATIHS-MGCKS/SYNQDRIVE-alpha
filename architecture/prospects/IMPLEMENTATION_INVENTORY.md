# PRS — implementation inventory

Repository baseline: `ae68a7f51713c54e210d448df42cfca48fcb8c0a`

## Frontend

| Path | Role |
|------|------|
| `frontend/src/master/components/ProspectsView.tsx` | Sole Acquisition Center UI (~597 LOC); mock state, import, AI enrich |
| `frontend/src/master/App.tsx` | Renders `ProspectsView` when `currentView === 'prospects'` |
| `frontend/src/master/navigation/master-nav.config.ts` | Sidebar link `id: 'prospects'`, `MASTER_ADMIN` permission |
| `frontend/src/master/navigation/master-nav-url.ts` | Canonical `view=prospects` |
| `frontend/src/master/navigation/master-nav.types.ts` | `MasterView` includes `'prospects'` |
| `frontend/src/lib/api.ts` | `api.prospects` list/get/create/update/delete/convert — **no import** |
| `frontend/src/components/patterns/status-utils.ts` | `prospectStatusTone` for **UI** status strings |
| `frontend/src/components/patterns/index.ts` | Exports prospect tone helpers |
| `frontend/src/master/components/MasterDashboardView.tsx` | Displays `totalProspects` from platform dashboard API |
| `frontend/src/i18n/translations/master.sidebar.v1.*.ts` | `master.nav.prospects` (9 locales) |
| `frontend/src/i18n/translations/master-dashboard-p2c1-*` | Dashboard + nav prospect strings |
| `frontend/src/i18n/hardcoded-copy-inventory.json` | Records hardcoded `Search prospects...` etc. |

**Absent:** `ProspectsPage.tsx` (deleted per ChangesView V4.x dead-code removal), detail route component, React Query hooks, CSV template download, file `<input type="file">`, tests targeting ProspectsView.

## Backend

| Path | Role |
|------|------|
| `backend/src/modules/prospects/prospects.module.ts` | Nest module |
| `backend/src/modules/prospects/prospects.controller.ts` | REST controller |
| `backend/src/modules/prospects/prospects.service.ts` | Prisma CRUD, import, convert |
| `backend/src/modules/prospects/prospects-catalog-admin-audit.http-security.spec.ts` | HTTP audit tests |
| `backend/src/app.module.ts` | Imports `ProspectsModule` |
| `backend/prisma/schema.prisma` | `Prospect` model, `ProspectStatus`, `ProspectPriority` enums |
| `backend/prisma/migrations/20260311224040_init/migration.sql` | `prospects` table DDL |
| `backend/prisma/seed.ts` | No prospect seed rows |
| `backend/src/modules/platform-admin/platform-dashboard.service.ts` | `totalProspects` count |
| `backend/src/modules/activity-log/master-admin-audit.policy.ts` | Semantic audit skip list for prospect mutations |
| `backend/src/modules/activity-log/master-catalog-admin-audit.service.ts` | `domain: 'PROSPECT'` mutations |
| `backend/src/modules/activity-log/master-admin-audit.contract.ts` | `MASTER_PROSPECT_CATALOG_MUTATION` |

**Absent:** DTO classes, CSV parser, import validation service, AI enrichment service, Bull queue processors, feature flags, OpenAPI-specific prospect schemas (only generic Prisma types).

## Static assets / fixtures

| Path | Role |
|------|------|
| _(none in repo)_ | No `prospects_batch_13.csv` or template CSV committed |
| `architecture/prospects/fixtures/synthetic-template-headers.csv` | P0 audit synthetic empty template headers |
| `architecture/prospects/fixtures/synthetic-research-row.csv` | P0 audit single synthetic row (no real PII) |

## Architecture references (non-authority until P0)

| Path | Role |
|------|------|
| `architecture/platform-reorientation/evidence/P5_B3_PR4_CATALOG_PROSPECTS_SEMANTIC_AUDIT_2026-11-18.md` | Catalog audit for prospect mutations |
| `docs/audits/ci-recovery/data/ci-r3b1r33-openapi-*.json` | Historical OpenAPI snapshot listing ProspectsController ops |

## Internationalization

| Coverage | Detail |
|----------|--------|
| Nav label | 9 locales via `master.nav.prospects` |
| ProspectsView body | **Mostly hardcoded English** — violates i18n rules; logged in hardcoded-copy inventory |
| Status/priority chips | English UI enums not translation keys |

## Tests

| Suite | Scope |
|-------|-------|
| `prospects-catalog-admin-audit.http-security.spec.ts` | Audit metadata on POST/PATCH/DELETE/import/convert |
| _(none)_ | ProspectsService unit/integration, ProspectsView vitest, E2E Playwright |

## Environment variables / feature flags

**None** prospect-specific located in repository search.

## Background jobs / queues

**None** prospect-specific.