# POPS-P0A — Canonical data authority matrix

**Legend — owner:** C=Platform Admin/Ops · D=Master Dashboard read-model · H=Health · O=Observability · B=Billing · S=Scaling · X=External monitoring

| Data item | Canonical owner | Source → API → UI | Persisted? | Competing consumers |
|-----------|-----------------|---------------------|------------|---------------------|
| Overall platform health (evaluator) | **C** (`evaluatePlatformOperationalStatus`) | producers → `composePlatformHealthSnapshot` → `/admin/platform-health`, ops context | No | D envelope sections |
| Ops `globalPlatformState` | **C** (`computeGlobalState`) | incidents + domains + health | No | Differs from evaluator alone (F25) |
| Domain chips (runtime/worker/dimo/billing/backup) | **C** (`computeDomainStatus`) | health, billing, resilience | No | Dashboard domain chips |
| Incidents list | **C** projection (`buildDashboardIncidents`) | alerts, billing, queues, resilience | **No entity** | D Action Center, legacy `/dashboard/operational` |
| Incident `id` | **C** deterministic keys | projection | Stable string only | Same across surfaces if same inputs |
| Incident severity | **C** + alert producers | projection rules | — | Must align with D caching TTL |
| `firstSeen` / `lastSeen` | **Mixed** (see 08_) | alerts vs `detectionTime` | — | Timestamp integrity risk |
| Critical signals | **C** (`buildCriticalSignals`) | duplicate of incidents | No | UI redundancy F21 |
| Service health rows | **C** (`buildServices`) | readiness checks | No | |
| Queue metrics | **O** | BullMQ → `/admin/ops/queues` | Redis queues | D `processing` section (P6-PR3) |
| Worker registry | **O** + **S** | monitoring + scheduler leader | Partial DB/logs | |
| Billing reconciliation count | **B** | Prisma → billing overview → incident | **Drift rows** DB | D via KPI port only |
| Telemetry stale / poll failures | **C/H** via monitoring | `dimoPollLog`, `vehicleLatestState` | Logs DB | |
| Enrichment backlog | **C** monitoring | `vehicleEnrichmentJob` | DB | Alert threshold >10 stuck |
| Resilience / backup | **C** reader | file/prometheus/env | External evidence | |
| Alertmanager firing | **X** via **C** adapter | HTTP → diagnostics | External | |
| Grafana deep links | **C** tools DTO | config flags | N/A | Placeholder panel path in service detail |
| Runbooks | **C** static map | `RUNBOOK_URLS` | N/A | Not routed to in-app docs |
| Support tickets | **Support module** | snapshot in legacy dashboard | DB | **Ops hardcodes 0** |
| Dashboard attention items | **D** Action Center | readers + cache | Redis | Must not become second incident engine |

## Synthetic / placeholder behaviors (CODE_VERIFIED)

- `supportCriticalOpen: 0` in ops `loadContext`.
- `edge` domain always `unknown`.
- `grafanaPanelPath: 'SynqDrive Ops'` placeholder.
- Incident `timeline` generated in enricher, not from events.
- Billing incidents use compose time as onset when not alert-backed.