# AGENT_CONTRACT — High Mobility Integration

## Before substantive HM work

1. Read this authority + `CURRENT_STATE.md` + `plans/P0_FINDINGS.md`.
2. Read registry row in `architecture/SYNQDRIVE_RENTAL_ARCHITECTURE.md`.
3. Cross-read **Vehicle Onboarding**, **Billing**, **VDC**, **DIMO** when touching registration, connectivity, or trips.
4. Registry status is `AUDIT_IN_PROGRESS` — **do not** promote to `AUTHORITY_ACTIVE` without Module Authority Standard gates + Production audit.

## Allowed changes (default)

Surgical extension of `backend/src/modules/high-mobility/` and documented consumers. Feature flags **Owner-only**. No autonomous sandbox/live cutover.

## Prohibited without Owner admission

- Arming `VEHICLE_REGISTRATION_HM_ONLY_CANONICAL_ENABLED` in production
- `ORGANIZATION_OFFBOARDING_PROVIDER_DISCONNECT_LIVE` against unintended tenants
- Credentialed HM production fleet mutations
- Core → Rental business-service imports

## Validation before PR

```bash
bash architecture/high-mobility/scripts/validate-graph.sh
bash architecture/scripts/validate-module-registry.sh
cd backend && npm test -- --testPathPattern=high-mobility
```

## Documentation obligations

Substantive HM changes update this authority (change ledger append) and consult neighboring authorities.