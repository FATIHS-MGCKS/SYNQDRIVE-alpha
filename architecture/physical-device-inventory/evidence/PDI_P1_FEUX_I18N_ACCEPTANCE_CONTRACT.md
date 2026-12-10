# PDI-P1 — FEUX and i18n acceptance contract

**Authorities:** [CANONICAL_AUTHORITY_MAP.md](../../frontend-ui-ux/governance/CANONICAL_AUTHORITY_MAP.md) · [Master Admin AGENT_CONTRACT.md](../../frontend-ui-ux/products/master-admin/AGENT_CONTRACT.md) · [SHARED_DESIGN_SYSTEM.md](../../frontend-ui-ux/design-system/SHARED_DESIGN_SYSTEM.md)

## FEUX component reuse (mandatory)

| UI area | Component / pattern |
|---------|---------------------|
| Page | Master route shell + `MasterPageHeader` |
| KPI | `MetricCard` |
| Filters | `MasterFilterBar` / existing filter chips |
| Table | Shared `DataTable` with responsive column API |
| Detail | `components/patterns/detail-drawer` |
| Entity refs | Master entity chips / links (vehicle, org) |
| Status | L3 status badges — **separate tokens** for lifecycle vs drift |
| Loading/error/empty | `MasterLoadingState`, `MasterErrorState`, empty illustrations |
| Theme | `theme.css` tokens — light/dark |

No new design system. No parallel modal dialog for primary detail.

## i18n (9 locales)

Canonical: `frontend/src/i18n/locales.ts` — `de`, `en`, `pl`, `fr`, `cs`, `nl`, `es`, `tr`, `it`.

### Key namespaces (extend `master.physicalDeviceInventory.*`)

| Area | Keys (semantic) |
|------|-----------------|
| Hub title/description | existing + unified page copy |
| KPI labels | `summary.total`, `summary.byStatus.*`, `identity.summary.*` |
| Filters | status, model, location, owner, drift reason labels |
| Table columns | all column headers + aria |
| Lifecycle statuses | `inventoryStatus.*` |
| Drift reasons | `driftReason.*` mirroring backend enum |
| Detail drawer | section titles, action labels, confirm dialogs |
| Audit `eventKind` | `audit.eventKind.*` per enum value |
| Errors | `errors.listLoad`, `errors.detailLoad`, permission denied |
| Empty states | hub + history empty |
| Tooltips | masking explanation, drift help, flag-gated actions |
| Vehicle typeahead | search placeholder, empty, error, permission-denied, debounce loading |

### Rules

- No hardcoded user-visible strings in new/changed TSX.
- Do not modify `hardcoded-copy-inventory.json` protected workflow artifacts without i18n governance admission.
- Do not spread `...en` into other locales to fake completeness.
- Native diacritics per `.cursor/rules/i18n.mdc`.

## Acceptance criteria

| Check | Command / method |
|-------|----------------|
| Structural i18n | `cd frontend && npm run i18n:check` |
| FEUX graph | `bash architecture/frontend-ui-ux/scripts/validate-graph.sh` |
| Responsive | Playwright viewports 375, 768, 1280 |
| Theme | Visual snapshot or manual dark/light on hub + drawer |
| a11y | axe or Playwright a11y on drawer focus trap |

Localization debt from P0 (audit enums) tracked as **must close** in P2 implementation PR.