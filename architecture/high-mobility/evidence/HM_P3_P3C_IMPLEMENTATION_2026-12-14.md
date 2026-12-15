# HM-P3 P3-C implementation slice

| Field | Value |
|-------|-------|
| **Phase** | HM-P3 P3-C |
| **Branch** | `cursor/hm-p3c-implementation-29cb` |
| **Prerequisite** | Scope #2720 + independent reviews #2722 on `main` @ `f5f50b9e9` |
| **Credentialed / production / flag arm** | **DENIED** |

## Delivered

1. **Disconnect semantics** — `deactivateHealthLink` writes `HM_HEALTH_DISCONNECTED`, syncs HM mirror `isLinked`, appends `UNLINKED` status history (identity preserved).
2. **PostgreSQL proofs** — `high-mobility-p3c-disconnect-offboard.postgres.integration.spec.ts` (`HM_P3C_DISCONNECT_OFFBOARD_PG=1`): disconnect preserves `Vehicle.id` + ACTIVE lifecycle; reconnect single active link; canonical offboard one `VEHICLE_OFFBOARDED` outbox + HM link `VEHICLE_OFFBOARDED` deactivation; disconnect does not emit lifecycle outbox.
3. **CI wiring** — VO-5B disposable Postgres orchestration + `npm run test:high-mobility:p3c-disconnect-offboard:postgres`.

## Tests

| Suite | Gate |
|-------|------|
| `high-mobility-p3c-disconnect-offboard.postgres.integration.spec.ts` | `HM_P3C_DISCONNECT_OFFBOARD_PG=1` |

## Architecture reuse

- HM disconnect → `HighMobilityVehicleLinkService` (no parallel offboard writer).
- Canonical offboard → existing `VehicleOffboardingService` link deactivation + single lifecycle outbox rail.