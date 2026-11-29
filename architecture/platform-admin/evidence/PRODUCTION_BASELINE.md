# Platform Admin — Production baseline (read-only)

| Field | Value |
|-------|-------|
| **PRODUCTION_AUDITED_AT** | 2026-11-29T16:56:00Z (17:56 CET) |
| **PRODUCTION_ACCESS** | `VERIFIED_READ_ONLY` |
| **HOST** | `srv1374778.hstgr.cloud` (SSH `synqdrive-admin`) |
| **ACTIVE_RELEASE** | `/opt/synqdrive/releases/20261128120347_v4994` |
| **DEPLOYED_SHA** | `e8c2422064309501dc31685ddca4ab16966b3cea` |
| **ORIGIN_MAIN_SHA** | `aa1e105e9d85ddec1077038b60cc5dea843c4d39` (**48 commits ahead**) |

## Topology (CONFIRMED)

| Component | Evidence |
|-----------|----------|
| Backend replicas | Prometheus `up{job="synqdrive-backend"}` → `127.0.0.1:3001` and `:3002` = 1 |
| Readiness :3001 | `status=ok`; `schedulerLeader` role **LEADER** |
| Readiness :3002 | `status=ok`; `schedulerLeader` role **FOLLOWER** |
| Workers metric | `synqdrive_worker_runtime_enabled` = 1 on both instances |
| Redis | `PONG` from redis-cli |
| Backup gauge age | ~14.7 h at audit (`(time()-synqdrive_backup_last_success_timestamp)/3600`) |

## Alertmanager (active sample, CONFIRMED)

Includes `IamSeedAdminEnabledInProduction` (**critical**, both 3001 and 3002), `HostDiskSpaceWarning`, `PaymentEmailDeadLetter`, `BatteryV2DeadLetterJobsPresent`. **Not reflected** in Master Dashboard `overallStatus` on `main`.

## PostgreSQL bounded aggregates (CONFIRMED, read-only)

Database: `synqdrive` · public tables: **494** · latest migration: `2026-11-28T12:16:16.434991+00`

| Query | Count | Notes |
|-------|------:|-------|
| `billing_payments` FAILED | 0 | |
| `stripe_webhook_events` FAILED | 4 | min 2026-09-18, max 2026-10-18 |
| `billing_reconciliation_drifts` open | 0 | |
| `dimo_poll_logs` last 1h | 100 | max started ~16:55Z |
| `dimo_poll_logs` FAIL/TIMEOUT 24h | 0 | |

## Limitations

- No customer row exports; counts only
- `backend.env` not readable as `synqdrive-admin`; DB access via `sudo` + `DATABASE_URL` line parse (Prisma query string stripped for psql)
- BullMQ queue depth not enumerated key-by-key in this baseline
- R9 webhook Redis cache key not read (optional)

## Drift statement

Operational **status code paths** match between deployed SHA and `origin/main` for platform-admin/observability/health/dashboard hooks. Security-governance harness files exist only on newer `main` commits.