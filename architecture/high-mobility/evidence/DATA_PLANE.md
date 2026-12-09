# High Mobility — data plane (P0)

## Ingestion paths

| Path | Service | Persistence |
|------|---------|-------------|
| Health MQTT V2 | `high-mobility-health-app-mqtt-consumer.service.ts` | Stream sync logs, latest health state, signal usage bridges |
| Telemetry MQTT V2 | `high-mobility-telemetry-app-mqtt-consumer.service.ts` | `high_mobility_stream_sync_logs`, `hm_latest_telemetry_states` |
| Legacy consumer | `high-mobility-mqtt-consumer.service.ts` | Delegates to health path (compatibility) |
| Health REST polling | `hm-health-polling.scheduler.ts` (workers) | Skips vehicles with active MQTT-driven freshness |
| Webhook status events | `high-mobility-webhook.service.ts` | Status history, clearance transitions, consent checks |

Normalization: `high-mobility-mqtt-payload.util.ts`, DTOs in `dto/high-mobility.dto.ts`.

Dedupe: `messageId` on stream sync logs (ingestion services).

## Routing and downstream handoff

`HighMobilityTelemetryRoutingService` — **Phase 2 scaffolding only**; adapter points log/debug; **no** Trip FSM, DIMO, ClickHouse, or health module writes (explicit TODO Phase 3 comments).

Health signal usage windows: `HmSignalUsageService` — per signal group freshness (SERVICE, TIRE, etc.).

## Prisma models (HM-specific highlights)

Census: `evidence/DATABASE_MODELS.tsv`, `evidence/DATABASE_ENUMS.tsv`.

Key enums: `HmSourceMode` (`DIMO_PLUS_HM`, `HM_ONLY`), `HmClearanceStatus`, `HmAppContainerType`.

Shared boundary tables: `VehicleProviderConsent`, `VehicleDataSourceLink`, `VehicleRegistryLifecycleOutbox`, `VehicleOnboardingCase` (owned by **Vehicle Onboarding** — HM consumes/writes via ports).

## Retention

From platform retention config (referenced in VDC bounded audit): HM stream sync logs **14d**, health sync logs **30d** (`RETENTION_HM_*`).

## Observability

Admin stream logs + consumer status endpoints; structured logs in MQTT base classes. No HM-specific Prometheus module row in registry (platform observability **NOT_STARTED**).

## Historical mirror

**None** for HM telemetry comparable to DIMO ClickHouse `telemetry_snapshots` (VDC audit CONFIRMED).