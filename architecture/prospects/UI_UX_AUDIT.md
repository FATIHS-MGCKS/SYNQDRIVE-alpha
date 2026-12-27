# PRS — UI/UX audit (Master Admin)

Authority references: [Master Admin FEUX](../../frontend-ui-ux/products/master-admin/AGENT_CONTRACT.md), shared patterns (`PageHeader`, `MetricCard`, `DetailDrawer`, `FormDialog`).

**Baseline component:** `frontend/src/master/components/ProspectsView.tsx`

## Navigation & routing

| Check | Result |
|-------|--------|
| Sidebar entry | ✓ `master-nav.config.ts` — localized label |
| URL | ✓ `?view=prospects` |
| Deep link to prospect detail | ✓ `?view=prospects&prospectId=` + `ProspectDetailView` (PRS-U-P5-002); drawer mock remains optional `detailMode=drawer` |
| Breadcrumb / back navigation | N/A single drawer |

## Layout & patterns

| Check | Result |
|-------|--------|
| `MasterPageHeader` | ✓ |
| `MetricCard` KPI row | ✓ — counts from local state only |
| `DataCard` / `DataTable` pattern | ✗ Raw `<table>` |
| `EmptyState` | ✗ Imported unused (PRS-F-015) |
| `DetailDrawer` | ✓ for detail |
| Design tokens (`surface-premium`, `sq-cta`) | ✓ per V4.8 migration notes |

## States

| State | Result |
|-------|--------|
| Empty | Blank table — no empty state component |
| Loading | **Not implemented** |
| Error | **Not implemented** |
| MFA / auth errors | **Not handled** at view level |

## Table / map

| Check | Result |
|-------|--------|
| Search / filters | ✓ client-side on mock/local data |
| Sort | ✓ |
| Pagination | ✗ |
| Map | Placeholder geometry + fake lat/lng (PRS-F-016) |
| Mobile | Horizontal scroll table; filters wrap — **not E2E verified** |

## CRUD operations

| Operation | UI behavior | Persists |
|-----------|-------------|----------|
| Create | Add modal → local state | No |
| Read list | Local state | No |
| Detail | Drawer | No |
| Update status / notes | Local state | No |
| Delete | **Not exposed** | — |
| Import | Mock wizard | No |
| Convert | Toast + local status | No |

## i18n

| Check | Result |
|-------|--------|
| Nav label | 9 locales |
| View copy | **English hardcoded** (PRS-F-014) |
| Status labels | English enums in filters |

## Accessibility

| Check | Result |
|-------|--------|
| Table headers | Present |
| Drawer focus trap | Inherited from `DetailDrawer` — **not manually tested** |
| Icon-only actions | Some buttons include text |
| axe / Playwright | **No** Prospects-specific suite |

## Authorization UX

View is behind Master shell (`MASTER_ADMIN`). No additional UI for MFA step-up on mutations — irrelevant today because no API calls.

## Conformance verdict

**Visual:** partially aligned with Master token migration.  
**Functional / MA standards:** **fails** — prototype not connected to platform data plane.

## Prospect detail route verification

| Question | Answer |
|----------|--------|
| Dedicated route component? | **No** — drawer only |
| Detail route URL verified? | **No routable detail** |
| Synthetic detail test | **BLOCKED** — cannot seed via UI API; drawer never opens with real data without local add/import mock |

**PROSPECT_DETAIL_ROUTE_VERIFIED:** `DRAWER_ONLY_NO_DEEP_LINK`  
**SYNTHETIC_DETAIL_TEST_RESULT:** `NOT_RUN_NO_API_INTEGRATION` — manual verification of drawer **layout** possible only after local “Add Prospect” (creates ephemeral client row, not representative of production DB shape).