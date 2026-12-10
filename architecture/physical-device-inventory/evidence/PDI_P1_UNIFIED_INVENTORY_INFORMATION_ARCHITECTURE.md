# PDI-P1 — Unified inventory information architecture

**Decision:** OD-PDI-001 · **FEUX:** Master Admin L2 page ([`MASTER_SCREEN_MATRIX.md`](../../frontend-ui-ux/products/master-admin/inventories/MASTER_SCREEN_MATRIX.md))

## Page framework

| Region | Pattern | Content |
|--------|---------|---------|
| Shell | Master app route `view=device-inventory` | Preserves deep links `?pdiDeviceId=` / `?physicalDeviceId=` |
| Header | `MasterPageHeader` | Title, description, icon; **primary actions:** Manual intake, Refresh |
| KPI row | `MetricCard` grid (responsive 2×2 → 4×1 mobile) | Total devices; by key statuses (AVAILABLE, INSTALLED, PENDING_RETURN, DEFECTIVE); identity summary (match / drift / unconfirmed counts); optional by-model top-N |
| Alert strip | Optional `MasterInlineAlert` | Stale DIMO sync timestamp; drift count threshold |
| Filters | `MasterFilterBar` | Search; inventory status; model; warehouse location; owner organization; **identity alignment** filter (drift reason multi-select); clear filters |
| Primary table | `DataTable` (server-backed) | Single inventory-centric row model with identity columns |
| States | `MasterLoadingState`, `MasterErrorState`, empty | Consistent with Security & Access list pages |
| Detail | `DetailDrawer` (not Dialog) | Opens from row, KPI drill-down, or query param |

## Row model (target columns)

| Column | Source domain | Notes |
|--------|---------------|-------|
| Inventory # | PDI | Sortable |
| Model | PDI | |
| Lifecycle status | PDI `inventoryStatus` | Distinct badge token from drift |
| Identity status | Monitoring projection | `PdiIdentityDriftReasonCode` — **not** interchangeable with lifecycle badge |
| Masked serial / IMEI | PDI API masking | |
| Vehicle | VO projection | Label + link; plate sub-line **only** if IAM permits (else omitted) |
| Hardware owner org | Org projection | |
| Assigned org | Assignment projection | When different from owner |
| Warehouse location | PDI | |
| Last drift evaluated | Monitoring | Relative time i18n |
| Row actions | — | Open detail; copy inventory #; external links |

## Identity monitoring integration

Monitoring is **not** a second primary table. Integration options (implementation chooses within FEUX):

1. **Preferred:** Identity columns + filters on primary table (installed R1 subset evaluates drift).
2. **Secondary panel (collapsible):** “Identity alignment” summary under KPI when filter active — still same table data source.

Live snapshot API may remain separate endpoint; UI merges presentation. Domain rule: **lifecycle** answers “where is the hardware?”; **drift** answers “does DIMO mirror match PDI serial?”

## Responsive layout

| Breakpoint | Behavior |
|------------|----------|
| Desktop ≥1024px | Full column set; drawer 480–560px |
| Tablet | Hide low-priority columns; horizontal scroll with sticky first column |
| Mobile | Card list variant or heavily condensed table; drawer full-viewport sheet |

## Wireframe (ASCII)

```
┌─────────────────────────────────────────────────────────────┐
│ [icon] Physical Device Inventory          [Intake] [Refresh]│
│ KPI │ KPI │ KPI │ KPI (identity summary)                     │
├─────────────────────────────────────────────────────────────┤
│ Search [____] Status▼ Model▼ Location▼ Owner▼ Drift▼        │
├─────────────────────────────────────────────────────────────┤
│ Inv# │ Model │ Life● │ Drift● │ Vehicle │ Owner │ … │ ⋮     │
│ ...  │       │       │        │         │       │   │       │
├─────────────────────────────────────────────────────────────┤
│ « 1 2 3 … »                              Showing 1-50 of N  │
└─────────────────────────────────────────────────────────────┘
                                          ┌──────────────────┐
                                          │ DetailDrawer      │
                                          │ (device)          │
                                          └──────────────────┘
```

## Navigation consistency

- Vehicle chip → Master connected vehicle / vehicle detail route (existing MA pattern).
- Organization chip → Organization detail (existing).
- Provider intelligence section → existing master-intelligence URLs (no new param namespace).