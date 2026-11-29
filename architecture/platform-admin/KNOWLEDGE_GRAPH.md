# Platform Admin — knowledge graph (human overview)

Machine-readable graph: [`graph/`](graph/) · Validator: `bash architecture/platform-admin/scripts/validate-graph.sh`

## Components

| Node | Role |
|------|------|
| `PlatformAdminModule` | NestJS boundary, DI wiring |
| `PlatformAdminService` | Monitoring DB queries, `getPlatformHealth` |
| `PlatformDashboardService` | Operational DTO composition |
| `PlatformOpsService` | Platform Ops hub, **currently imports dashboard status helpers** |
| `HealthService` | `/health/readiness` producer |
| `QueueMonitoringService` | BullMQ counts (replica-local client) |
| `PlatformResilienceStatusService` | Backup/offsite/restore reader |
| Master `operational-cache` | Frontend snapshot + 60s refresh / 5m stale hint |

## Data flow (current — CONFIRMED)

```text
Health + Queues + DIMO token + DB monitoring
    → getPlatformHealth [#1]
    → getOperationalDashboard [#2/#3]
    → GET /admin/dashboard/operational
    → operational-cache → dashboard + sidebar [#6]

Parallel: PlatformOpsService.loadContext → same health + billing + incidents [#4]
Parallel: VehiclesOperationalService → getPlatformHealth [#5]
```

## Target flow (PROPOSED — PAD-DEC-003)

```text
Signal producers → single Platform Ops evaluator (shared/platform-operational-status)
    → DTO projection → dashboard / sidebar / ops / vehicles (read-only consumers)
```

## Epistemic legend

- **CONFIRMED:** inspected source or Production probe with evidence id
- **PROPOSED:** owner decision or future work
- **CONTRADICTED:** code violates documented invariant

## Open gaps

- PAD-INV-002 dependency inversion
- No last-known state on main
- Alertmanager criticals not in aggregate status