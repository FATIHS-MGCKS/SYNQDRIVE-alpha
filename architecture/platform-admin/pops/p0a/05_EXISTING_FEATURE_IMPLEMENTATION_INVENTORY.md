# POPS-P0A — Feature & implementation inventory

## Backend (`backend/src/modules/platform-admin/`)

| Feature | Entry | Status |
|---------|-------|--------|
| Ops overview | `GET /admin/ops/overview` | IMPLEMENTED |
| Incidents list/detail | `/admin/ops/incidents*` | IMPLEMENTED |
| Services + detail | `/admin/ops/services*` | IMPLEMENTED |
| Queues / workers / schedulers | `/admin/ops/queues|workers|schedulers` | IMPLEMENTED |
| Infrastructure summary | `/admin/ops/infrastructure-summary` | IMPLEMENTED |
| Alertmanager | `/admin/ops/alertmanager-summary`, `/alerts` | IMPLEMENTED |
| Resilience | `/admin/ops/resilience` | IMPLEMENTED |
| Tools (Grafana flags) | `/admin/ops/tools` | IMPLEMENTED |
| DIMO webhook health | `/admin/ops/dimo-webhook-health` | IMPLEMENTED |
| DI S4 status | `/admin/ops/driving-intelligence-s4` | IMPLEMENTED |
| Legacy operational dashboard | `/admin/dashboard/operational` | IMPLEMENTED (parallel) |
| Master Dashboard V2 envelope | `/admin/dashboard/read-model/v2/envelope` | IMPLEMENTED |

## Frontend (`frontend/src/master/platform-ops/`)

| Surface | Component | Status |
|---------|-----------|--------|
| Hub shell | `PlatformOpsHub.tsx` | IMPLEMENTED |
| Sections | Overview, Incidents, Services, Processing, Infrastructure, Resilience, Diagnostics | IMPLEMENTED |
| Drawers | Incident, Service detail | IMPLEMENTED |
| URL state | `platform-ops-url.ts` | IMPLEMENTED |
| Polling | 60s overview + tab data | IMPLEMENTED |
| Tests | URL, DIMO presentation, DI S4 panel | PARTIAL coverage |

## Database entities (evidence for incidents — not incident rows)

- `billingReconciliationDrift`, `billingPayment`, `stripeWebhookEvent`
- `dimoPollLog`, `vehicleLatestState`, `vehicleEnrichmentJob`
- BullMQ job counts (Redis)

## Not implemented / placeholder

- Incident acknowledge / resolve / history
- Rich per-incident diagnostics contract
- Issue-specific runbook routing in SPA
- Clickable Grafana URLs in service drawer
- Nine-locale ops hub copy
- Primary section tabs in page header (`tabsAriaLabel` missing)