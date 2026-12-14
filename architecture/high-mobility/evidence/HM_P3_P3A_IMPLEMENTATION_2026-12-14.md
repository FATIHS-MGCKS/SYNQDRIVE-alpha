# HM-P3 P3-A implementation slice

| Field | Value |
|-------|-------|
| **Phase** | HM-P3 P3-A |
| **Branch** | `cursor/hm-p3a-implementation-29cb` |
| **Prerequisite** | Scope #2696 + independent reviews #2698 on `main` |
| **Credentialed / production / flag arm** | **DENIED** |

## Delivered

1. **Register-flow facade** — `HighMobilityRegisterActivationService`; `HighMobilityVehicleRegisterController` delegates all register/activate HTTP to the facade; HM_ONLY creation continues through `HighMobilityRegistrationService` → `VehicleRegistrationConvergencePort` when `VEHICLE_REGISTRATION_HM_ONLY_CANONICAL_ENABLED` is armed (unchanged default OFF).
2. **PostgreSQL proof** — `high-mobility-register-canonical.postgres.integration.spec.ts` (`HM_P3A_REGISTER_CANONICAL_PG=1`): success, pending clearance rejection, idempotent retry via register service entry (mocked provider / no live HM REST).
3. **Unit / HTTP** — facade delegation spec; existing HTTP security matrix updated for facade wiring.

## Tests

| Suite | Path |
|-------|------|
| Facade delegation | `high-mobility-register-activation.service.spec.ts` |
| Convergence routing | `high-mobility-registration.convergence-routing.spec.ts` |
| HTTP security | `high-mobility-vehicle-register.http-security.integration.spec.ts` |
| PG canonical register | `high-mobility-register-canonical.postgres.integration.spec.ts` |

## npm

`npm run test:high-mobility:p3a-register-canonical:postgres` (disposable DB gate only).