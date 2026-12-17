# Master Dashboard V2 — historical data & migration safety (P7 normative)

**Resolves:** R07-001, R07-002

## 1. Fact vs snapshot semantics

| Type | Storage | Mutable | Use |
|------|---------|---------|-----|
| **Authoritative fact** | `platform_dashboard_historical_fact` (proposed table) | append-only | trends, compliance aggregates |
| **Snapshot** | ephemeral Redis / read-model cache | yes | dashboard live only — **not** historical truth |
| **Derived aggregate** | `platform_dashboard_historical_aggregate_daily` | upsert idempotent | charts |

## 2. Time boundaries

- **Storage:** UTC instant (`timestamptz`).
- **Reporting:** API param `reportingTimeZone` (IANA) — default **proposed** `Europe/Berlin` for Owner (OD-MD-P7-REPORTING-TZ).
- Day/month buckets computed in reporting TZ, stored as UTC range metadata on aggregate row.

## 3. Expand/contract migrations

| Phase | Pattern |
|-------|---------|
| P7-PR1 | Expand: add tables + nullable columns; backfill job **off** |
| P7-PR2 | Expand: aggregate tables; dual-read optional |
| P7-PR3 | Contract: drop deprecated columns only after `mixedVersionMin` past |

**mixedVersionMin (proposed):** all production backend replicas report application version ≥ introducing version for **≥ 72 hours** (3 rolling deploy cycles) **and** zero active pods on prior version per deployment attestation — not elapsed time alone.

**Mixed-version:** during deploy, old replicas ignore new tables; new replicas write facts — scheduler leadership prevents duplicate aggregation (P7-SCHED-01).

## 4. Idempotent aggregation

- Natural key: `(factType, subjectId, bucketStartUtc, bucketGrain)`.
- Upsert on conflict; replay-safe worker with checkpoint table `historical_agg_checkpoint`.

## 5. Bounded backfill (OD-MD-P7-BACKFILL — Owner approved)

| Parameter | Proposed default | OD |
|-----------|------------------|-----|
| Max window per job | 31 days | OD-MD-P7-BACKFILL |
| Max rows per run | 500_000 | OD-MD-P7-BACKFILL |
| Concurrency | 1 per leader | — |
| Kill switch env | `MASTER_DASHBOARD_HISTORICAL_AGG_DISABLED=1` | — |
| Backfill enable env | `MASTER_DASHBOARD_HISTORICAL_BACKFILL_ENABLED=1` (default off) | P7-PR4 |

## 6. Retention & privacy (OD-MD-P7-RETENTION — Owner approved; statutory not assumed)

| Class | Proposed retention | Erasure |
|-------|-------------------|---------|
| Operational aggregates (non-PII) | 24 months hot | delete bucket on org hard-delete event |
| PII-bearing counts | 12 months | GDPR erasure worker hook P7-PR3 |
| Legally retained financial facts | **not stored in dashboard historical tables** — link to Billing records only | Billing authority |

PII-bearing metrics: **12 months** maximum (purpose limitation; mandatory erasure hooks). Legally retained financial records remain under **Billing authority** only — not duplicated in dashboard historical tables.

## 7. Rollback limitations

| Change | Git revert sufficient? | Forward recovery |
|--------|------------------------|------------------|
| Read-model code | Yes | redeploy |
| New tables with data | **No** | migration down script + data archive OR feature flag off + stop writer |
| Aggregates populated | **No** | truncate aggregates table + rebuild from facts |

**P7-PR1 merge requirement:** document `docs/ops/master-dashboard-historical-rollback.md` with explicit manual steps.

## 8. Scheduler / multi-replica

- Use existing platform scheduler leadership pattern (Scaling Process).
- Only leader runs aggregation; followers read-only.
- Test: two disposable Nest boots — single leader acquires lease (P7-SCHED-01).

## 9. Acceptance binding

| ID | Measurable condition |
|----|---------------------|
| P7-MIG-01 | Expand migration applies on empty DB + seeded DB |
| P7-MIG-02 | Contract migration guarded by feature flag |
| P7-MIG-03 | Backfill respects row cap — aborts with metric |
| P7-MIG-04 | Kill switch stops enqueuer within 1 poll |
| P7-PRIV-01 | Org erasure removes subject rows in test fixture |