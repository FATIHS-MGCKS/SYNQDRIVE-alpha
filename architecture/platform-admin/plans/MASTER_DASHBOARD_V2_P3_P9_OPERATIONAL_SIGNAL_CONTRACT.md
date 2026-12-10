# Master Dashboard V2 — operational signal contract (P3 normative)

**Resolves:** R03-001 … R03-005 · **Implements:** PAD-DEC-011, PAD-DEC-012  
**Companion:** [`operations/SOURCE_FRESHNESS_AUTHORITY_MATRIX.md`](../operations/SOURCE_FRESHNESS_AUTHORITY_MATRIX.md) rows 1–19

## 1. Principles (fail-closed)

1. **Observation time** (`sourceObservedAt`) is the only clock for freshness — never `generatedAt` / composition time (PAD-DEC-013).
2. **HEALTHY** requires `coverage=COMPLETE` and all **required** signals `FRESH` per §2.
3. **UNKNOWN** / **INCOMPLETE** / **STALE** — never upgrade to HEALTHY to hide gaps.
4. **No fabricated monitoring:** if live poll unavailable → `monitoringCollectedInComposition=false` and status ≠ HEALTHY.
5. Prometheus **target completeness** and **worker liveness** are distinct from **Redis queue depth**.

## 2. Per-signal contract (dashboard-relevant rows)

TTL columns are **Owner-approved** defaults (**OD-MD-SIGNAL-TTL-BUNDLE=APPROVED**) subject to authoritative observation timestamps and production verification. **UNKNOWN must never become HEALTHY** when freshness or coverage is insufficient.

| Row | Signal | Authoritative source | Observation field | Proposed TTL | Required? | Missing behavior | Acceptance IDs |
|-----|--------|---------------------|-------------------|--------------|-----------|------------------|----------------|
| 1 | API readiness | `HealthService.checkReadiness` | `checkedAt` (new field) | 120s | Yes | UNKNOWN | P3-SIG-01 |
| 2 | PostgreSQL | readiness + `synqdrive_dependency_up{dep="postgres"}` | scrape timestamp | 120s | Yes | UNKNOWN | P3-SIG-02 |
| 3 | Redis | readiness + gauge | scrape timestamp | 120s | Yes | UNKNOWN | P3-SIG-03 |
| 4 | ClickHouse | readiness / probe | probe time | 300s | Optional if disabled | NOT_APPLICABLE | P3-SIG-04 |
| 5 | Backend replicas | Prometheus `up{job="synqdrive-backend"}` | scrape | 90s | Yes | INCOMPLETE coverage | P3-SIG-05, P3-COV-01 |
| 6 | Queue counts | `QueueMonitoringService` | `observedAt` on DTO | 60s | Yes | unavailable status, not zero | P3-SIG-06 |
| 7 | Worker runtime | `RuntimeStatusRegistry` | bootstrap heartbeat | 300s | Yes | INCOMPLETE if disabled on required replica | P3-SIG-07 |
| 8 | Scheduler lease | Redis lease diagnostics | `lastRenewAt` | lease TTL + 30s | Yes | UNKNOWN | P3-SIG-08 |
| 9 | Monitoring summary | **Live** poll log max(`startedAt`) | newest event | 1800s | Yes | UNKNOWN; **not** DB window aggregate as FRESH | P3-SIG-09 |
| 10 | DIMO token | `DimoAuth.getHealthSnapshot` | `developer.status` change time | token TTL wall | If configured | UNKNOWN | P3-SIG-10 |
| 11 | DIMO polling | poll logs newest success | `startedAt` | 1200s | Yes | UNKNOWN | P3-SIG-11 |
| 12 | DIMO R9 webhook | `DimoR9WebhookHealthService` | `checkedAt` cache | 45s fresh / 300s stale | Optional | UNKNOWN | P3-SIG-12 |
| 13 | High Mobility | HM ingestion | `lastReceivedAt` | 3600s | Optional | NOT_APPLICABLE until HM gate | P6-HM-02 BLOCKED |
| 14 | Stripe webhooks | backlog gauge + row timestamps | gauge scrape | 300s | If Stripe on | commercial attention only | P6-SEP-03 |
| 15 | Stripe reconciliation | `reconciliationLastRunAt` | run time | 86400s | If configured | UNKNOWN | P5-KPI-08 |
| 16 | Notifications | Alertmanager / outbox | alert `startsAt` | per alert | Optional | UNKNOWN | P6-ACT-02 |
| 17 | Local backup | Prometheus textfile gauge | `last_success_timestamp` | see §6 | Yes | UNKNOWN if mismatch | P3-SIG-17 |
| 18 | Offsite backup | resilience JSON | `lastSyncAt` | n/a | Yes | UNKNOWN (no fabrication) | P6-BAK-01 |
| 19 | Restore validation | resilience JSON | `lastRunAt` | n/a | Yes | UNKNOWN; ok ≠ healthy overall | P6-BAK-01 |

## 3. Expected backend replica inventory (PAD-DEC-012) — authoritative membership

**Source of expected membership (not Prometheus discovery alone):**

1. **Production / staging:** `SYNQDRIVE_EXPECTED_BACKEND_TARGETS` JSON array of `{ "instance", "job", "replicaId" }` — materialized from deployment config (VPS replica A/B ports 3001/3002) during **read-only attestation** (§11).
2. **CI / disposable:** Fixture file `backend/scripts/test/fixtures/prometheus/expected-backend-targets.json` checked into repo.

**Coverage dimensions (all persisted on composition DTO):**

| Field | Meaning |
|-------|---------|
| `expectedMembership` | Targets from §3.1 registry |
| `discoveredTargets` | Present in Prometheus SD / static scrape config |
| `reachableTargets` | `up==1` at observation time |
| `failedTargets` | Discovered & expected but `up==0` (negative evidence retained) |
| `missingTargets` | Expected but not in discovered set |
| `staleObservation` | Scrape timestamp older than signal TTL |

**Rules (fail-closed):**

- If `expectedMembership.length === 0` → `coverage=INCOMPLETE` (**never** COMPLETE).
- If any **missing** or **failed** expected target → `coverage=INCOMPLETE`; failed targets listed in `coverageEvidence.failed[]` even when other gaps exist.
- `coverage=COMPLETE` only when every expected target is reachable and observation fresh.
- Aggregate **HEALTHY** requires `COMPLETE` + required signals FRESH (§1).

### 3.1 Prometheus label selectors (discovery assist only)

| Target | Label selectors | Role |
|--------|-----------------|------|
| Backend replicas | `job="synqdrive-backend"`, `env="$CI_ENV"` | Reachability check vs expected registry |
| Node exporter (backup) | `job="node"` optional | Backup signal row 17 only |
| Alertmanager | `job="alertmanager"` | Required when incident source = alert (row 16); else `alertmanagerCompleteness=NOT_CONFIGURED` |

**Alertmanager unavailable:** `alertmanagerCompleteness=UNAVAILABLE`; alert-derived incidents omitted; **do not** substitute historical alerts as FRESH (row 16 → UNKNOWN for alert-sourced freshness).

## 4. Redis backlog vs worker liveness

| Dimension | Source | Semantics |
|-----------|--------|-----------|
| Shared Redis backlog | `QueueMonitoringService` platform Redis | Depth/waiting/failed; **retained failed count is history** (PAD-DEC-006) |
| Replica worker liveness | per-replica `RuntimeStatusRegistry` | Consumer enabled and heartbeat fresh |
| Composition rule | P3-PR3 | Queue criticality does not imply all replicas healthy; worker INCOMPLETE blocks HEALTHY |

## 5. PAD-DEC-011 resolution (live monitoring)

**Deliverable PR:** P3-PR3 (combined with PAD-DEC-012 — single operational authority PR; parallel **implementation** tracks inside PR via subtasks, **one merge** to avoid partial authority).

- Replace historical-window monitoring aggregates for freshness with **newest successful poll timestamp** query bounded by index.
- Set `observations.monitoringCollectedInComposition=false` when only historical SQL used.
- Tests: extend F05 + new `master-dashboard-monitoring-observation.p3.spec.ts` (disposable PG + mocked clock).

## 6. Per-signal PR and acceptance binding (19 rows)

| Row | Introducing PR | Acceptance IDs |
|-----|----------------|----------------|
| 1–3 | P3-PR2 | P3-SIG-01..03 |
| 4 | P3-PR3 | P3-SIG-04 |
| 5 | P3-PR3 | P3-SIG-05, P3-COV-01..04 |
| 6 | P3-PR2 | P3-SIG-06, P6-QUE-01 |
| 7 | P3-PR3 | P3-SIG-07 |
| 8 | P3-PR3 | P3-SIG-08 |
| 9 | P3-PR3 | P3-SIG-09 |
| 10 | P3-PR2 | P3-SIG-10 |
| 11 | P3-PR3 | P3-SIG-11 |
| 12 | P3-PR3 | P3-SIG-12, P6-ACT-02 |
| 13 | P6-PR4 | P6-HM-02 (BLOCKED_EXTERNAL when HM gate closed) |
| 14–15 | P6-PR2 | P6-SEP-03, P5-KPI-08 |
| 16 | P6-PR5 | P6-ACT-02 |
| 17–19 | P6-PR5 | P3-SIG-17, P6-BAK-01, P6-BAK-02 |

Canonical inventory: [`MASTER_DASHBOARD_V2_P3_P9_CANONICAL_INVENTORY.json`](MASTER_DASHBOARD_V2_P3_P9_CANONICAL_INVENTORY.json).

## 7. Backup & queue threshold alignment (Owner proposals — not approved)

### OD-MD-BACKUP-THRESHOLD-ALIGN

| Option | Parameters | Benefit | Risk |
|--------|------------|---------|------|
| A (recommended) | Code aligns to alert: ok≤48h, stale≤72h, critical>72h | Operator single truth | Code change |
| B | Alerts align to 26h/48h/72h code | Preserve code | Alert noise change |
| C | Display UNKNOWN when code≠alert | No false HEALTHY | Weaker operator signal |

**Blocking:** P3-PR3 before claiming backup domain `ok`.

### OD-MD-QUEUE-THRESHOLD-ALIGN

| Option | Parameters | Benefit | Risk |
|--------|------------|---------|------|
| A (recommended) | Single table in signal contract: delayed>50 critical; delayed>10 or waiting>100 warning (matches `queue-monitoring.service.ts` L111–112) | Code truth | May differ from legacy alerts |
| B | Harmonize alerts to code thresholds | Consistent | Infra change |
| C | UNKNOWN when alert≠code | Safe | Less automation |

**Blocking:** P3-PR3 queue facet tests.

**Threshold-policy disagreement:** When code thresholds ≠ alert thresholds and Owner has not approved alignment → backup/queue domain status **UNKNOWN** with **negative evidence** preserved (`lastKnownCritical`, failed target lists, queue depth snapshot). **Never** HEALTHY.

### PAD-CON-002 (degraded vs critical)

Binding: `shared/platform-operational-status/operational-status-contract.ts` — **DEGRADED is not promoted to CRITICAL** without fresh confirmed severity. P3-DOM-01 regression enforces; no Owner override unless new OD explicitly maps a domain (none today).

## 8. Removing temporary verified-HEALTHY restriction

**Preconditions (all required):**

1. P3-PR3 merged with P3-SIG-05, P3-COV-01, P3-COV-03 passing on `main`.
2. `coverage=COMPLETE` observed in CI fixture with full prom target set.
3. P3-SIG-09 proves monitoring freshness from live observation.
4. Owner signs OD-MD-SIGNAL-TTL-BUNDLE **or** runtime remains fail-closed UNKNOWN beyond candidates.
5. Post-merge attestation row in Platform Admin evidence (no registry promotion).

Until then, P2A **S07/S08** invariants remain binding.

## 9. Performance budgets (R03-005 / R02-002)

Measured in **disposable PostgreSQL CI** + mocked externals; p95 over 50 sequential requests @ concurrency 1.

| Endpoint / operation | p95 budget | Max SQL round-trips | Acceptance |
|------------------------|------------|---------------------|------------|
| `GET` operational dashboard compose | 2500ms | 40 | P3-PERF-01 |
| Section reader: platform health | 800ms | 12 | P3-PERF-02 |
| Section reader: billing snapshot | 600ms | 8 | P3-PERF-03 |
| Section reader: organizations attention | 600ms | 10 | P4-PERF-01 |

Regression: fail if budget exceeded by >15% vs baseline captured at P3-PR5 merge.

## 10. Redis cache

Normative detail: [`MASTER_DASHBOARD_V2_P3_P9_CACHE_SECURITY_CONTRACT.md`](MASTER_DASHBOARD_V2_P3_P9_CACHE_SECURITY_CONTRACT.md) (P3-PR4).

## 11. Production read-only attestation template (no production access in planning)

**Artifact:** `architecture/platform-admin/evidence/templates/PRODUCTION_PROM_TARGET_ATTESTATION_TEMPLATE.md`  
**Process:** Owner-authorized read-only SSH captures `SYNQDRIVE_EXPECTED_BACKEND_TARGETS` + Prometheus `up` query output; attaches to PAD-EV record; satisfies P3-COV-03 **only** when signed — not required for repo CI (fixtures suffice).

## 12. Incident identity & recovery (PAD-DEC-014/015)

**PR:** P6-PR6 (canonical inventory).

Stable `sourceId` format: `{domain}:{signalRow}:{stableKey}` (hash stable fields only).  
Same-signal recovery: when row returns FRESH healthy, incident auto-resolves in Action Center without new persistence layer — **projection-only** state machine tests P6-INC-01.