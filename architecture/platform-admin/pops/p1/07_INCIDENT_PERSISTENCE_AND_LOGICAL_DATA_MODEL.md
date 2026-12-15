# POPS-P1 — Incident persistence and logical data model

**Owner binding:** INC-01, INC-02  
**P1 constraint:** Logical design only — **no Prisma migration** in P1 (`00_` § authorization).

## Entity relationship (logical)

```mermaid
erDiagram
  INCIDENT ||--o{ INCIDENT_EVENT : appends
  INCIDENT ||--o{ INCIDENT_DOMAIN_REF : references
  INCIDENT ||--o| INVESTIGATION_PROGRESS : optional
  INCIDENT }o--|| INCIDENT_FINGERPRINT : dedupe_key
  INCIDENT_EVENT }o--o| DIAGNOSTIC_SNAPSHOT : may_embed

  INCIDENT {
    uuid id PK
    string publicId UK
    string fingerprint UK
    enum lifecycleStatus
    enum severity
    timestamptz firstDetectedAt
    timestamptz lastOccurredAt
    timestamptz acknowledgedAt
    timestamptz recoveredAt
    timestamptz resolvedAt
    boolean onsetAuthoritative
    jsonb semanticTitleRef
    jsonb semanticSummaryRef
  }

  INCIDENT_EVENT {
    uuid id PK
    uuid incidentId FK
    enum eventType
    timestamptz occurredAt
    timestamptz recordedAt
    string actor
    jsonb payload
  }

  INCIDENT_DOMAIN_REF {
    uuid id PK
    uuid incidentId FK
    string domain
    string refType
    string refId
  }
```

## Table: `incident` (logical)

| Column | Type | Notes |
|--------|------|-------|
| `id` | UUID | Internal PK |
| `public_id` | text | Stable external id (`incident:{source}:{key}` migration from projection) |
| `fingerprint` | text | Dedupe key (`08_`) |
| `source_system` | enum | `monitoring`, `billing`, `support`, `resilience`, `queue`, … |
| `lifecycle_status` | enum | `06_` |
| `severity` | enum | Distinct from lifecycle |
| `title_ref` | jsonb | I18N-01 semantic message reference |
| `summary_ref` | jsonb | Semantic summary |
| `onset_authoritative` | boolean | INC-02 |
| `first_detected_at` | timestamptz | UTC |
| `last_occurred_at` | timestamptz | UTC |
| `last_observed_at` | timestamptz | Last signal observation |
| `acknowledged_at` | timestamptz nullable | |
| `last_state_changed_at` | timestamptz | |
| `recovered_at` | timestamptz nullable | |
| `resolved_at` | timestamptz nullable | |
| `evaluated_at` | timestamptz nullable | Last health cross-check |
| `organization_ids` | uuid[] | Tenant scope when applicable |
| `version` | int | Optimistic lock |

## Table: `incident_event`

Append-only chronology (`10_`). No updates/deletes except compliance retention job (P2 policy).

## Table: `incident_fingerprint_registry`

Tracks active fingerprint → incident mapping for dedupe and merge decisions.

## Indexing strategy

| Index | Rationale |
|-------|-----------|
| `(lifecycle_status, severity, last_occurred_at DESC)` | Incidents tab default sort |
| `(fingerprint)` unique where not resolved | Dedupe |
| `(source_system, last_observed_at)` | Adapter diagnostics |
| GIN `(organization_ids)` | Tenant-filtered queries |

## Retention

**Owner decision pending** (`38_`): minimum historical query window for `RESOLVED` incidents. Architecture assumes **retain by default**; purge is explicit job with audit.

## Migration mapping (projection → persistence)

| Projection field | Persistent field | Notes |
|------------------|------------------|-------|
| `id` | `public_id` | Preserve for XWS parity |
| `state: 'open'` | `lifecycle_status` | Stop hardcoding (AF09) |
| `firstSeen` / `lastSeen` | timestamp columns | Stop compose-clock billing (F11) |
| `timeline[]` | `incident_event` rows | |

## Referential integrity

Domain refs are **soft** — incident survives domain row deletion; events record `domain_ref_stale`.