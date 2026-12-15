# POPS-P1 — Temporal integrity and event history contract

**Owner binding:** INC-02 (C)

## Timestamp semantics

| Field | Meaning | Authority |
|-------|---------|-----------|
| `occurredAt` (per event) | When the underlying condition happened in domain | Domain adapter when known |
| `firstDetectedAt` | First time platform ingested signal | Central Authority |
| `lastOccurredAt` | Latest domain occurrence | Central |
| `lastObservedAt` | Latest successful observation poll/webhook | Central |
| `acknowledgedAt` | Operator ack | Central |
| `lastStateChangedAt` | Lifecycle transition | Central |
| `recoveredAt` | Recovery signal accepted | Central |
| `resolvedAt` | Formal closure | Central |
| `evaluatedAt` | Cross-check with health evaluation | Health Authority |

**Storage:** UTC in PostgreSQL; localized display in UI (I18N-01).

## Authoritativeness rules

| Rule | Enforcement |
|------|-------------|
| `onsetAuthoritative: false` | UI shows “onset unknown” — **never** fabricate domain times (F11 billing) |
| Compose clock forbidden | Ingestion must not set all times to `evaluatedAt` |
| Poll window ≠ incident onset | Monitoring rate alerts document window in event payload, not as fake onset |
| Refresh must not reset ages | Read API returns persisted timestamps (P0B-AF01) |

## Event history contract

Chronology is **complete persisted stream** (`incident_event`), not recomposed drawer arrays.

### Required event types

`detected`, `severity_changed`, `observation`, `acknowledged`, `investigation_started`, `recovery_detected`, `resolved`, `diagnostic_fetched`, `comment` (optional P2)

### Payload guidelines

- Include `sourceSystem`, `adapterVersion`, optional `domainEvidenceRef`.
- Semantic strings via message refs — not raw DE strings (P0B-AF11).

## UI display contract

| Mode | Requirement |
|------|---------------|
| Relative | Locale-aware (`date-fns` / platform formatter) — not `formatRelativeDe` only (F08) |
| Absolute | Tooltip or secondary line with timezone |
| Timeline | One row per event; no duplicate summary paragraphs (F13) |

## Replica / restart

Timestamps survive process restart; `generatedAt` on API envelope is **not** a substitute for incident times.

## Regression matrix

| ID | Test |
|----|------|
| F11 | Billing incident retains `onsetAuthoritative: false` until domain provides event |
| P0B-AF01 | Two sequential GETs return identical `firstDetectedAt` |
| F08 | Absolute time visible in drawer |