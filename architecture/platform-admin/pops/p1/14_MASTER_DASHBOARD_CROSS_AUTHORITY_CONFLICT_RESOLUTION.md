# POPS-P1 — Master Dashboard cross-authority conflict resolution

**Owner binding:** XWS-01 (B), HEALTH-01 (C)  
**Source conflicts:** `p0b/06_MASTER_DASHBOARD_CROSS_AUTHORITY_AUDIT.md` (XWS-01..04)

## Conflict inventory and resolutions

### XWS-01 — Billing commercial incident ingress divergence

| Aspect | Today (P0B) | Target |
|--------|-------------|--------|
| Ops path | `BillingAdminService.getOverview()` live | Unchanged producer **truth** |
| Dashboard path | `BillingDashboardKpiPort` → blocked external adapter → **null** | Port consumes **same** ingestion feed as Ops or HTTP internal read model |
| Symptom | Billing incidents on Ops only | **Eliminated** — single writer to Incident Authority |
| Owner | Shared Billing + MAD + POPS | Bilateral KPI producer milestone |

**Acceptance:** For fixture org with billing incidents, Action Center count === Ops incidents tab count (filtered).

### XWS-02 — Support critical suppressed in Ops

| Aspect | Today | Target |
|--------|-------|--------|
| Dashboard | `loadSupportSnapshot` may be >0 | Unchanged |
| Ops | `supportCriticalOpen: 0` hardcoded (AF02) | Support adapter ingests real stats |
| Incident list | Support-shaped incidents missing | Present with `source_system: support` |

**Acceptance:** AF02 regression; support fingerprint in persistence.

### XWS-03 — Action Center health stub vs full snapshot

| Aspect | Today | Target |
|--------|-------|--------|
| Action Center | `buildPlatformHealthProjectionForIncidents` queue-only | `PlatformHealthReadV1` full dimensions (filtered presentation) |
| Ops | Full `composePlatformHealthSnapshot` | Published by Health Authority — same snapshot id |
| Symptom | Alerts missing in Action Center composition | **Eliminated** |

**Acceptance:** Monitoring-derived incidents appear in both surfaces when severity ≥ warning.

### XWS-04 — Triple global health narrative

| Narrative | Source | Target role |
|-----------|--------|-------------|
| Evaluator `overallStatus` | `evaluatePlatformOperationalStatus` | **Canonical** overall dimension |
| Ops `computeGlobalState` | OR logic in composer | **Removed** as authority — UI uses Health Authority |
| Incident severities | Incident list | Attention input only — not substitute for health |

**HEALTH-01 resolution:**

- Six dimensions minimum (`15_`).
- `computeGlobalState` deprecated; compatibility shim during migration (`33_`).
- UI explains degraded/critical with dimension breakdown (F25, F18).

## Shared invariants (same incident context)

| Invariant | Specification |
|-----------|---------------|
| `incidentId` | Identical `publicId` |
| `severity` | Same enum mapping |
| `lifecycleStatus` | Same (post persistence) |
| `lastOccurredAt` | Same UTC instant |
| `title` / `summary` | Same semantic message refs |

## Evaluation clock

Single `evaluatedAt` per published health snapshot — readers must not use independent `evaluationNow` (P0B medium conflict).

## Non-actions

- Does not reverse P6-PR3 queue/worker intelligence merge on Dashboard.
- Does not change PAD-DEC ownership of financial KPI semantics.