# PDI-P4 — PDI-PR-004A-SERIALIZER implementation evidence

**Task:** PDI-T-401 (admitted scope: identity-monitoring live-snapshot serializer path)  
**Branch:** `cursor/pdi-pr-004a-serializer-5d61`  
**Baseline main:** `48e72912ca121a8d05bf17eb172ab40ae4f1cf92`

## Change summary

- Introduced `pdi-read-response.serializer.ts` — default-deny plate gate via `assertPdiReadJsonOmitsPlateFields`; `allowLicensePlate` fails closed until PDI-TD-IAM-PLATE-001 hook is proven.
- `PdiIdentityMonitoringService.getLiveSnapshot()` no longer selects or returns `licensePlate`; uses `buildPdiVehicleDisplayLabel` (plate-free projection).
- Unit tests: `pdi-read-response.serializer.spec.ts`, updated `pdi-identity-monitoring.service.spec.ts`.
- Frontend monitoring DTO: `licensePlate` optional (API omission).

## Validation (local PR HEAD)

```bash
cd backend && npm test -- pdi-identity-monitoring pdi-read-response.serializer physical-device-inventory-read-models
```

```bash
bash architecture/physical-device-inventory/scripts/compute-normative-plan-bundle-sha256.sh
# PLAN_BUNDLE_SHA256=9171603406d4e609f24353696ca41f241bd86e3ee87f852b95c8804803d4fcf1
```

## Residual (out of admitted 004A scope)

- Vehicle install search plate policy → PDI-PR-004C / PDI-T-404 when endpoint ships.
- Monitoring UI plate column still renders `—` until FEUX hub work (P5+) or IAM-driven column visibility.