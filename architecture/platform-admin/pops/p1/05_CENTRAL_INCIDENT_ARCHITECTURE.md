# POPS-P1 — Central incident architecture

**Owner binding:** INC-01 (B + D), INC-02 (C), INC-03 (C)  
**Replaces as authority:** Compose-time `buildDashboardIncidents()` lifecycle semantics (migration path in `33_`).

## Mission

Provide **one** PostgreSQL-backed Incident Authority that:

1. Accepts normalized signals from domain producers (**ingestion** — `09_INCIDENT_INGESTION_AND_IDEMPOTENCY_SPECIFICATION.md`).
2. Maintains stable identities, fingerprints, deduplication, and correlation (see `08_`).
3. Executes lifecycle state machine (`06_`) with federated domain facts in drawer diagnostics (`12_`).
4. Exposes versioned read contracts shared with Master Dashboard (XWS-01).

## Logical components

```mermaid
flowchart LR
  subgraph ingestion
    ADP[Domain adapters]
    FP[Fingerprint service]
    IDEM[Idempotency gate]
  end
  subgraph core
    AUTH[Incident Authority service]
    REPO[Incident repository]
    EVT[Event append log]
  end
  subgraph edge
    API[Ops Incident API v1]
    ING[Ingestion API internal]
  end
  ADP --> FP --> IDEM --> AUTH
  AUTH --> REPO
  AUTH --> EVT
  API --> AUTH
  ING --> AUTH
```

## Hybrid architecture (B + D)

| Concern | Central (B) | Federated (D) |
|---------|-------------|---------------|
| Lifecycle state, ack, resolve | **Central** | — |
| Stable `incidentId` | **Central** | — |
| Event chronology (`10_`) | **Central** | Domain may retain raw logs |
| Root-cause narrative | Summary in central | **Provider fetches** detail on demand |
| Billing payment rows, alert logs | Reference IDs only | **Domain DB** |

## Ingestion principles

- **Idempotency key:** `(sourceSystem, fingerprint, windowBucket)` — duplicate deliveries append observation events, not duplicate incidents.
- **Severity:** Declared at ingestion; may be revised by operator or automated policy with audit event.
- **Auto-promotion:** `DETECTED` → `OPEN` when signal crosses actionable threshold (configurable per source).
- **Recovery detection:** Domain adapters emit `recovery_signal`; Authority transitions toward `RECOVERED` without implying operator ack.

## Failure and partial dependency behavior

| Condition | Behavior |
|-----------|----------|
| Producer unreachable | Ingestion marks source `degraded`; does not delete open incidents |
| Unknown onset time | `onsetAuthoritative: false`; UI shows explicit uncertainty (INC-02) |
| Queue unobserved | No synthetic worker incident (preserve P0B test invariant until observability wired) |

## Non-goals

- ITSM ticketing replacement.
- Automatic Stripe/webhook repair (RUN-01, SEC-01).
- Cross-tenant incident correlation.

## Related specifications

| Topic | Document |
|-------|----------|
| State machine | `06_` |
| Data model | `07_` |
| Identity / dedupe | `08_` |
| Timestamps | `10_` |
| Diagnostics | `11_`–`12_` |
| API contracts | `26_` |
| Migration | `33_` |