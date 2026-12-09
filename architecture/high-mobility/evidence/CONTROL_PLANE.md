# High Mobility — control plane (P0)

Repository baseline: `7d22e19dd29733bfeabced937f9135e99ea7e416`. Mechanical route census: `evidence/HTTP.tsv` (**72** mounted routes).

## NestJS module wiring

| Item | Evidence |
|------|----------|
| Module | `backend/src/modules/high-mobility/high-mobility.module.ts` |
| App import | `backend/src/app.module.ts`, `backend/src/workers/workers.module.ts` |
| Controllers (5) | Admin, vehicle register, webhook, diagnostics, compatibility — `evidence/NEST_BINDINGS.tsv` |
| Providers (24) / exports (16) | `evidence/NEST_BINDINGS.tsv` |

## Configuration surface

Dual app containers:

- `HM_HEALTH_APP_*` — health signals, health MQTT consumer, legacy webhook default path
- `HM_TELEMETRY_APP_*` — full telemetry stream, separate fleet service

Global MQTT fallback: `HM_MQTT_V2_*` merged in `high-mobility.config.ts`.

Readiness flags: `oauthReady`, `mqttReady` per app; degraded mode logs warnings when incomplete.

## Lifecycle and registration

| Flow | Owner / entry | Notes |
|------|---------------|-------|
| Eligibility check | `HighMobilityEligibilityService` + admin API | Caches last result per VIN |
| Fleet clearance create/update/status | `HighMobilityFleetService`, telemetry-app fleet variant | Provider vehicle id stored on `high_mobility_vehicles` |
| HM-only canonical vehicle create | `HighMobilityRegistrationService` → `VehicleRegistrationConvergencePort` when `VEHICLE_REGISTRATION_HM_ONLY_CANONICAL_ENABLED` | Default **false** (`vehicle-registration-convergence.config.ts`) |
| Legacy / shadow paths | Registration + shadow observation specs | V2B PR1–PR9 evidence under `architecture/vehicle-onboarding/` |
| Vehicle activation | `HighMobilityVehicleActivationService` | Emits registry lifecycle events consumed by onboarding outbox |
| Tenant access | `high-mobility-tenant-access.policy.ts` | Org-scoped admin mutations |

### V2B reconciliation (read-only)

| Topic | State on main |
|-------|----------------|
| `VEHICLE_REGISTRATION_HM_ONLY_CANONICAL_ENABLED` | Default off; arming routes to convergence port |
| `VEHICLE_REGISTRATION_CONVERGENCE_BILLING_SINGLE_RAIL` | **Throws on load** if enabled (V2B-PR6) |
| Billing on activation | `vehicle-registry-lifecycle-outbox.processor.ts` → `onVehicleProvisioned({ retroactiveAuthorized: true })` |
| PR9A production readiness | **NOT_EXECUTED** per vehicle-onboarding evidence |

## Webhooks

Public routes under `/api/v1/integrations/high-mobility/webhook{,/health,/telemetry}` — **no** `RolesGuard`; HMAC verification per app secret (`high-mobility-webhook.service.ts`).

## Org offboarding / provider disconnect

`organization-offboarding-provider-disconnect.service.ts` — live HM fleet DELETE when `ORGANIZATION_OFFBOARDING_PROVIDER_DISCONNECT_LIVE=1` (adapter in organizations module). Mock path when `ORGANIZATION_OFFBOARDING_PROVIDER_MOCK_ALLOWED=1`.

## Admin / platform operations

Master Admin APIs under `/api/v1/admin/high-mobility/*` (compatibility, readiness, health-app & telemetry-app fleet ops, stream diagnostics). Consumed by Master UI views (see `FRONTEND.md`).

## Reachability classification (P0)

| Surface | Class |
|---------|-------|
| HM module in app + workers | **Active runtime** (when credentials present) |
| MQTT consumers | **Implemented** — leader/worker replica behavior follows global scheduler patterns |
| Telemetry routing downstream | **Implemented inactive** (stubs only) |
| Canonical HM_ONLY cutover | **Implemented inactive** (flag default off) |