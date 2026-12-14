# POPS-P1 — Compatibility, migration, and rollback

**Owner binding:** INC-01, XWS-01

## Phased migration

| Phase | Write authority | Read authority | Rollback |
|-------|-----------------|----------------|----------|
| M0 (today) | Projection | Projection | n/a |
| M1 Dual-write | Ingestion → DB + projection diff | Projection primary | Disable writer |
| M2 Cutover | DB only | DB; projection adapter read-only compare | Feature flag → M1 |
| M3 Decommission | DB only | DB | Restore adapter from git tag (emergency) |

## Consumer inventory

Migrate in order:

1. `PlatformOpsService`
2. `PlatformDashboardService` / operational dashboard
3. `MasterDashboardActionCenterSectionReader`
4. Certification scripts (`run-operational-status-service-path.mjs`, frontend URL tests)
5. Any external docs referencing projection ids

## ID preservation

`publicId` values match projection keys — URLs remain valid.

## Dual-read telemetry

Log fields: `projectionOnly`, `persistedOnly`, `fieldMismatch[]` — dashboard for cutover confidence.

## Database rollback

Prisma migrations reversible in P2 planning — P1 defines logical model only.

## Feature flags

| Flag | Purpose |
|------|---------|
| `POPS_INCIDENT_AUTHORITY_WRITE` | Ingestion on |
| `POPS_INCIDENT_READ_V1` | API consumers |
| `POPS_DEPRECATE_PROJECTION` | M3 |

## Compatibility with production

Production SHA not re-verified in P1 (`00_`) — cutover requires Owner deploy + CI gate.