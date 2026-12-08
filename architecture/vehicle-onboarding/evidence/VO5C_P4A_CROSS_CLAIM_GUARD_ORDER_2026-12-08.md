# VO5C-P4A cross-claim guard order remediation (2026-12-08)

## Root cause

`VehicleOnboardingOffboardController` registered `RolesGuard` **before**
`MasterVehicleOffboardAdmissionGuard`. For `MASTER_ADMIN` role metadata, `RolesGuard`
requires `user.platformRole === MASTER_ADMIN` and throws unstructured
`ForbiddenException('Insufficient role permissions')` when only org membership claims
`MASTER_ADMIN`.

Canonical VO5C-P4A authority requires membership-only cross-claims to fail with typed code
`MASTER_VEHICLE_OFFBOARD_PLATFORM_MASTER_ADMIN_REQUIRED` from the admission guard without
mutation.

## Contract

- [`research/CHANGE_LEDGER.md`](../research/CHANGE_LEDGER.md) VO5C-P4A role authority closure
  (2026-10-09)
- [`CURRENT_STATE.md`](../CURRENT_STATE.md) VO5C-P4A admission + MFA floor
- `MasterVehicleOffboardAdmissionGuard` unit tests for membership-only cross-claim

## Fix

Controller-local guard order only (no global `RolesGuard` change):

1. `MasterVehicleOffboardAdmissionGuard` — platform `MASTER_ADMIN` + typed 403
2. `RolesGuard` — RBAC metadata enforcement
3. `MasterVehicleOffboardMfaGuard` — step-up / owner exception

Default-deny preserved; org membership cannot substitute for platform authority.

## Local verification

- `master-vehicle-offboard-admission.guard.spec.ts` — PASS
- `vehicle-onboarding-offboard.controller.security.spec.ts` — PASS (order assertion)
- Full `vo5c-p4a-offboard.http-security.postgres.integration` — requires disposable PostgreSQL
  (`VO5C_P4A_OFFBOARD_HTTP_PG=1`); executed on GitHub VO-5B gate at exact remote HEAD.