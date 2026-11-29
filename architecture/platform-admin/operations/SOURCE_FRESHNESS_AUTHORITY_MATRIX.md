# Source freshness authority matrix (19 signals)

**Legend:** Thresholds listed are **candidates** from code/alerts — **not owner-approved** unless OD3/OD4/OD5 say otherwise. Where no authority exists → conservative **UNKNOWN** after response consumption.

| # | Signal | Canonical source | Observation timestamp | Existing threshold candidate | Scope | Required? | Current behaviour | Proposed until OD |
|---|--------|------------------|----------------------|------------------------------|-------|-----------|-------------------|-------------------|
| 1 | API readiness | `HealthService.checkReadiness` | none (`responseMs` only) | Alert `SynqdriveBackendDown` for 2m | Replica | Yes | Treated as now | OD3: 2m candidate or UNKNOWN |
| 2 | PostgreSQL | readiness check + `dependency_up` gauge | metrics cron 30s | `PostgreSQLUnavailable` 2m critical | Replica | Yes | Binary ok/error | OD3 |
| 3 | Redis | readiness + gauge | 30s | `RedisUnavailable` 2m critical | Replica | Yes | Binary | OD3 |
| 4 | ClickHouse | readiness soft + blackbox | probe 60s | `ClickHouseUnavailable` 5m warning | Host optional | Optional if disabled | ok/disabled | Optional NA |
| 5 | Backend replicas | Prometheus `up` | scrape 30s | `SynqDriveBackendDown` | Platform | Yes | Not in aggregate | OD6 target set |
| 6 | Queue counts | `QueueMonitoringService` | none | code 10/50; alerts 10/25 | Platform Redis | Yes | Zeros on error | Per-queue completion time |
| 7 | Worker runtime | `RuntimeStatusRegistry` + gauge | bootstrap | `BullMQWorkersDisabled` 5m critical | Replica | Yes | error if disabled | Never N/A |
| 8 | Scheduler leadership | Redis lease diagnostics | `lastAcquireAt`/`lastRenewAt` | lease TTL in election service | Platform | Yes | always ok in readiness | Lease freshness OD3 |
| 9 | Monitoring summary | DB `dimo_poll_logs` etc. | poll `startedAt` | 20%/5% error, 30m vehicle stale | Platform history | Yes | `generatedAt` now | Newest event time |
| 10 | DIMO token | `DimoAuth.getHealthSnapshot` | `expiresAt`, `lastErrorAt` | expiry wall clock | **Replica-local** | If DIMO configured | dead `token.status` check | `developer.status` map |
| 11 | DIMO polling | poll logs | `startedAt` | `DimoSnapshotSuccessRateLow` 20m | Platform | Yes | in monitoring | Newest success |
| 12 | DIMO R9 webhook | `DimoR9WebhookHealthService` | `checkedAt` Redis cache | **45s cache, 300s staleAfter** (config) | Platform | Optional | Has real policy | Reuse pattern |
| 13 | High Mobility | HM ingestion `lastReceivedAt` | per vehicle | none | Platform | Optional | Not in overall | Fresh negative only |
| 14 | Stripe webhooks | DB FAILED count + backlog gauge | row `created_at` | `StripeConnectWebhookBacklogCritical` | Platform | If Stripe on | All-time FAILED | Separate history vs backlog |
| 15 | Stripe reconciliation | `reconciliationLastRunAt` | run time | none | Platform | If configured | unused in overall | OD7 |
| 16 | Notifications | outbox dead letters / alerts | varies | alert rules | Platform | Optional | Ops unknown row | Alert-only |
| 17 | Local backup | textfile `last_success_timestamp` | gauge timestamp | code 26h/72h; alert 48h | Host | Yes | age in resilience | **OD4** |
| 18 | Offsite backup | resilience JSON | sync timestamp | none | Host | Yes | unknown in prod | UNKNOWN |
| 19 | Restore validation | resilience JSON | `lastRunAt` | none | Host | Yes | unknown | UNKNOWN |

**Production note (PAD-EV-PROD-DB):** `billing_payments` FAILED = 0; `stripe_webhook_events` FAILED = 4 (stale history); DIMO polls active (100/h).