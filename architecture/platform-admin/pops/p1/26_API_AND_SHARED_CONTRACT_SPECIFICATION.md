# POPS-P1 — API and shared contract specification

**Consumers:** Operations Center, Master Dashboard, certification scripts  
**Versioning:** `v1` URL prefix `/api/v1/master/platform-ops/...` (exact paths — P2 implementation detail subordinate to contracts)

## Core read models

### `OperationalIncidentReadV1`

| Field | Type | Notes |
|-------|------|-------|
| `publicId` | string | URL id |
| `lifecycleStatus` | enum | `06_` |
| `severity` | enum | |
| `sourceSystem` | enum | |
| `title` | SemanticMessageRef | |
| `summary` | SemanticMessageRef | |
| `timestamps` | object | `10_` |
| `onsetAuthoritative` | boolean | |
| `organizationIds` | string[] | |
| `subject` | object | optional `vehicleId`, `queueName` |
| `actions` | DiagnosticActionV1[] | runbook/grafana |

### `PlatformHealthReadV1`

| Field | Type |
|-------|------|
| `snapshotId` | uuid |
| `evaluatedAt` | ISO |
| `overallStatus` | enum |
| `dimensions` | HealthDimensionV1[] |
| `isStale` | boolean |

### Write APIs (operator)

| Endpoint | Transition |
|----------|------------|
| `POST .../incidents/{id}/ack` | `operator_ack` |
| `POST .../incidents/{id}/investigate` | start investigation |
| `POST .../incidents/{id}/resolve` | resolve with note |

Auth: SEC-01 matrix (`29_`).

## Ingestion (internal)

`POST .../internal/incidents/ingest` — service token + idempotency header.

## Error envelope

RFC7807-style `problem+json` with semantic `type` refs.

## Compatibility

During M1 dual-read, optional `projectionDiff` diagnostic header — removed M3 (`33_`).