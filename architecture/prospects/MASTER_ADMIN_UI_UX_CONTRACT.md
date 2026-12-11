# PRS — Master Admin UI/UX contract

**Authority:** `architecture/frontend-ui-ux/products/master-admin/` + PRS-OD-001, 006

## Information architecture (proposed)

Single **Acquisition** hub under existing Master Admin `?view=` pattern (exact view key TBD in P2 — e.g. `prospects` retained):

| Surface | Purpose |
|---------|---------|
| Overview | KPIs, pipeline summary, tasks due |
| Pipeline | Kanban/table by lifecycle |
| Prospect list | Search, filters, bulk actions |
| Detail (drawer + page) | Full record |
| Import/export | CSV + job status |
| Research (Mistral) | Job queue & review |
| Map | Geographic view |
| Analytics | Funnel metrics (honest denominators) |

Not eight top-level nav roots — grouped tabs/sections inside Acquisition hub.

## Routing (hybrid detail)

- List: `?view=prospects`
- Detail page: `?view=prospects&prospectId={uuid}` (refresh-safe)
- Drawer: same query optional `detailMode=drawer` for quick view

## KPI formulas (no fiction)

| KPI | Definition |
|-----|------------|
| Total prospects | Count platform-global prospects non-archived |
| Conversion rate | `CONVERTED` / (`CONVERTED`+`LOST`+`DISQUALIFIED`) over selected period |
| Open tasks | `status=OPEN` tasks assigned to viewer or team |

## UX requirements

- Loading/error/empty/unauthorized states per FEUX L0–L4.
- Pagination server-side; filter persistence in URL query.
- Import preview diff UI; AI `REVIEW_REQUIRED` comparison.
- PRS AI budget panel: monthly EUR cap (default 30), consumption %, warning at 80%, batch cost estimate before submit.
- Manual compliance: contact eligibility/objection fields; AI outreach **draft** editor only (no send button without separate legal admission).
- 9 locales — keys under `master.prospects.*` (future).
- Remove: hardcoded `prospects_batch_13.csv`, mock enrichment timers, static demo rows.

## Design system

Reuse `components/ui`, master patterns from Organizations/Vehicles detail layouts.