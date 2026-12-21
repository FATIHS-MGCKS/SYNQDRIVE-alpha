# PDI-P4 — PDI-PR-004C-INSTALL-MUTATIONS implementation evidence

**Tasks:** PDI-T-403, PDI-T-404  
**Branch:** `cursor/pdi-pr-004c-install-mutations-13c4`  
**Baseline main:** `6ce728ee1f2178adbe52266b7b6c46fdf2c4bea2`

## Change summary

- **PDI-T-403:** `pdi-install-mutation-revalidation.ts` — centralized install mutation eligibility (device, vehicle registry/org, `VEHICLE_PDI_INSTALL_OCCUPIED`); wired from `physical-device-inventory-p1b1.writes.ts` transaction path (independent of search UI).
- **Authorization:** Existing controller guards retained; extended `physical-device-inventory.controller.security.spec.ts` for install/uninstall `MASTER_INTEGRATIONS` step-up and vehicle-install-search read step-up.
- **PDI-T-404:** `GET admin/physical-device-inventory/vehicle-install-search` via `PdiVehicleInstallSearchService` using VO-aligned `buildRegisteredOperationalWherePdiInstallPicker` (no `licensePlate` in `q`); `displayLabel` from `buildPdiVehicleDisplayLabel` only; bounded `limit` ≤ 50; excludes occupied vehicles.
- **PDI-T-403 race:** `lockVehicleRowForInstallMutation` (`vehicles` `FOR UPDATE`) in install transaction after device lock.
- **MOI:** `02dfda5c-2a11-48f4-af60-4da78362b18e` (replaced invalid fragment).
- **Execution state:** Reconciled merged PDI-PR-004B into `completed_prs`; opened PDI-PR-004C tracking row.

## Validation (local)

```bash
cd backend && npm test -- pdi-install-mutation-revalidation pdi-vehicle-install-search physical-device-inventory.controller.security
```

```bash
bash architecture/physical-device-inventory/scripts/compute-normative-plan-bundle-sha256.sh
# PLAN_BUNDLE_SHA256=9171603406d4e609f24353696ca41f241bd86e3ee87f852b95c8804803d4fcf1
```

```bash
bash architecture/scripts/validate-module-registry.sh
```

## Residual

- Picker UI (P6) still consumes endpoint when hub/drawer workstreams land.
- Intelligence panel GA certification still requires IAM formal attestation (`PDI-TD-IAM-MFA-001`).