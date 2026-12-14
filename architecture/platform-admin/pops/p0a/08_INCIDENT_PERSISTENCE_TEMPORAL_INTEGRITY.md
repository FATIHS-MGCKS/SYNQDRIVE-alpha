# POPS-P0A — Incident persistence & temporal integrity

**Status:** CODE_VERIFIED (repository) · Production parity **UNVERIFIED** for P0A (no authenticated Master Admin session repro)

## Model assessment

| Question | Finding | Evidence |
|----------|---------|----------|
| Persisted lifecycle entities? | **No** dedicated incident store | No Prisma model; `buildDashboardIncidents()` in `backend/src/synq/platform-operational-status/platform-operational-dashboard-projection.ts` |
| Stable identifiers? | **Yes** — deterministic strings | `incident:alert:*`, `incident:source:billing-reconciliation-drifts`, etc. |
| Survive refresh? | **Ids stable** if underlying condition persists | Recomputed each `GET /admin/ops/overview` |
| Survive backend restart? | Same | No memory-backed incident cache in `PlatformOpsService` |
| Ack / resolve / history? | **Not implemented** in ops UI contract | `state` always `'open'` in `enrichIncidents()` |
| Deduplication? | **At composition** — one row per source key per request | Not cross-request occurrence counters |

## Timestamp provenance

| Incident class | `firstSeen` / `lastSeen` source | Authoritative onset? |
|----------------|----------------------------------|----------------------|
| Alert-derived (telemetry, enrichment backlog alert) | Alert `firstSeen`/`lastSeen` when present, else compose-time `evaluatedAt` | `onsetAuthoritative: true` only when both alert times exist |
| Billing reconciliation / failed payments / stripe sync | **`detectionTime`** (= ops `generatedAt`) | **`onsetAuthoritative: false`** → explains **“0 seconds ago”** after refresh (F11) |
| Queue critical source incident | `detectionTime` | false |
| UI display | `formatRelativeDe()` only | No absolute locale-formatted timestamps (F08) |

**Monitoring refresh ≠ new occurrence:** Billing and source-key incidents still **look** newly detected on each poll when `detectionTime` is used — operational misrepresentation risk (F11, F23).

## Ops enrichment effects

`PlatformOpsService.enrichIncidents()` (`platform-ops.service.ts`):

- Synthetic `timeline` (detected + “Zuletzt aktualisiert”).
- `diagnostics.timestamp` = `inc.lastSeen`.
- No linkage to historical alert state beyond current composition inputs.

## Consequences for operators

- Cannot investigate **resolved** or **past** incidents in-product without external systems (Grafana, DB, logs).
- Recurring issues may appear as **continuously open** with resetting age if `detectionTime` paths dominate.
- Dashboard Action Center and Ops hub may show **different** incident sets when composition inputs differ (billing port stub vs live billing admin).

## P0B obligations

- Reproduce F11/F23 on production with billing drifts present.
- Trace alert `firstSeen` population for telemetry/enrichment rows.
- Compare incident sets: Action Center vs Ops overview vs legacy `/admin/dashboard/operational`.