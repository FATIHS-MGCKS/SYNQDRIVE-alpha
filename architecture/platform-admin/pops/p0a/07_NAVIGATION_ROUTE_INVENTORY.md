# POPS-P0A — Navigation & route inventory

## Entry points

| From | Target |
|------|--------|
| Sidebar `platform-ops` | `?view=platform-ops` (default `platformOps=overview`) |
| Footer system status pill | Same |
| Dashboard status hero / domain chips | `applyMasterDrilldownUrl('platform-ops', …)` |
| Dashboard incidents | `drilldownView` + params |
| Legacy `?view=platform-health` | Migrated → `platform-ops` |
| Settings monitoring tab | Redirect to diagnostics alerts |
| Direct URL | All params in `readPlatformOpsLocation` |

## Query parameters

| Param | Purpose |
|-------|---------|
| `view` | Must be `platform-ops` |
| `platformOps` | Section: overview \| incidents \| services \| processing \| infrastructure \| resilience \| diagnostics |
| `platformOpsTab` | Sub-tab for processing or diagnostics |
| `incidentId` | Drawer selection |
| `serviceId` | Service drawer |

## Navigation behaviors (CODE_VERIFIED)

- Opening incident from **overview** sets `section: 'incidents'` → leaves overview (F03).
- Overlay drawer when `incidentId` set on non-incidents sections (e.g. deep link).
- `navigateSection` clears `incidentId` / `serviceId`.
- Browser back: `popstate` re-reads URL.

## Refresh controls

- Hub header refresh → `usePlatformOpsOverview` only.
- Overview card refresh → same.
- Tab panels → separate 60s `usePlatformOpsTabData`.

## Runbook / Grafana

- Incident drawer: external `<a href={runbookUrl}>`.
- Service drawer: text-only Grafana placeholder.
- Diagnostics Tools: config chips (Grafana/Prometheus/Alertmanager).

## Gaps

- No breadcrumbs component on hub.
- Seven sections configured as tabs but **not rendered** without `tabsAriaLabel`.