# POPS-P1 — Operations Center information architecture

**Owner binding:** NAV-02 (C)

## Entry point

Preserve existing Master Admin route: `?view=platform-ops` (Bestandsschutz).

## Five-tab model

| Tab | `opsTab` | Primary questions answered |
|-----|----------|------------------------------|
| 1 Overview | `overview` | “How is the platform right now?” |
| 2 Incidents | `incidents` | “What must we investigate?” |
| 3 System & Infrastructure | `system` | “Are workers, DB, queues healthy?” |
| 4 Integrations | `integrations` | “Are externals connected?” |
| 5 Observability | `observability` | “Metrics, logs, runbooks?” |

## Single incident inventory

All actionable incidents appear in **Incidents** tab — Overview shows **attention summary** only (counts + top items), not a divergent list (F06, F20).

## Content placement rules

| Content | Tab | Not duplicated in |
|---------|-----|-------------------|
| Health dimension grid | Overview | System (detail drill-down only) |
| Queue/worker tables | System | Overview cards link here |
| Grafana links | Observability | Overview may show 1–2 pinned links max |
| Runbook registry browser | Observability | Drawer contextual runbooks (RUN-01) |
| Billing drift rows | Incident drawer diagnostics | Overview count only |

## Coordinated refresh

| Mechanism | Policy |
|-----------|--------|
| Global snapshot version | Increment on health/incident publish |
| Tab-scoped polling | Stop overview poll when not visible (P0B-AF13) |
| Manual refresh | Single control per tab — no duplicate timers (F20, AF16) |

## Legacy parallel dashboard

AF10 intentional legacy `PlatformDashboardService` — migration M2 routes through read API; removal scheduled post certification (`33_`).

## Related

Navigation deep links: `19_`  
Responsive/a11y: `20_`