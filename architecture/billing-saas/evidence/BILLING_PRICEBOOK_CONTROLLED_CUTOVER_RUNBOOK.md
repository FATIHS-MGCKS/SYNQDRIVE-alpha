# Billing pricebook — controlled production cutover runbook (repository)

| Field | Value |
|-------|-------|
| Status | **PREPARATION** — execution requires Owner gates (OD-RELEASE-AUTH, OD-P3-CUTOVER, DSRG deploy instruction) |
| Contract | [`LOCK_NAMESPACE_AND_SERIALIZATION.md`](../contracts/LOCK_NAMESPACE_AND_SERIALIZATION.md) |
| External barrier evidence | [`BILLING_PRICEBOOK_EXTERNAL_BARRIER_2026-12-20.md`](../../dsrg/evidence/BILLING_PRICEBOOK_EXTERNAL_BARRIER_2026-12-20.md) |
| Terminal closure | [`BILLING_CUTOVER_TERMINAL_CLOSURE_2026-12-20.md`](./BILLING_CUTOVER_TERMINAL_CLOSURE_2026-12-20.md) |

## T1 binding rule

**Canonical rolling deploy is forbidden** for the first billing pricebook cutover while P2–P5 migrations are pending (database truth: `_prisma_migrations`) or `SYNQDRIVE_BILLING_PRICEBOOK_FIRST_CUTOVER_ARMED=true`.

- **Interlock (reaches the OLD on-production executor):** the candidate `lib/vps-vo5c-deploy-admission.lib.sh` calls `billing_pricebook_cutover_assert_canonical_rolling_deploy_allowed` (exit **43** when blocked); `vps-deploy-release.sh` calls it unconditionally. Only the registered cutover executor's own descendants, inside a valid window, may run the migrating deploy (`SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_NO_ROLLING=1` alone never suffices).
- **Intended path:** the hash-verified bootstrap entry only (see [`BILLING_CUTOVER_BOOTSTRAP_TRANSITION_2026-12-20.md`](../../dsrg/evidence/BILLING_CUTOVER_BOOTSTRAP_TRANSITION_2026-12-20.md)). **Superseded:** the former env-driven interface (`SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_PHASE=…`, `…_RELEASE_ACK`) no longer exists.

## Principal

`sudo -n -H /opt/synqdrive/shared/billing-pricebook-cutover-bootstrap/bin/billing-cutover-entry.sh <subcommand>` as `synqdrive-admin` (uid 0, `SUDO_USER=synqdrive-admin`). Replicas live under the **root** PM2 daemon (`PM2_HOME=/root/.pm2`).

## Phase map (enforced, SHA-bound state file)

| Phase | Subcommand | Notes |
|-------|-----------|-------|
| P0 | `preflight --sha SHA` (read-only) / `status` | health 200, nginx `-t`, barrier render model on live site, root PM2 visible, pending P2–P5 migrations, disk |
| begin | `begin --sha SHA --ack YES` | writes window token (CUTOVER_SHA, expiry) |
| P1 | `barrier-on` | nginx 503 barrier + verify (GET 200 / mutations 503) |
| P2a/b | `drain-flag`, `drain-wait` | `BILLING_PRICEBOOK_MUTATIONS_DRAINING=true` + Retry-After; wait |
| P2c | `contain` | root-PM2 stop both replicas; HOLD-gated verification |
| P3 | `migrate` | candidate deploy script (backup, migrate, build, boot-check), no `current` switch; after start, abort/re-run is HOLD |
| P4 | `promote` | `current` switch, replica A then B, post-deploy verify, P4B16 attestation required |
| `full` | `full --sha SHA --ack YES` | begin → … → promote; leaves the window **open** |
| P5 | operator G01 / smoke | not automated |
| P7 | `finish --smoke-ack YES` | env restore, replica reload, barrier removal byte-exact, verify off |
| — | `abort` | pre-migrate only |

### Maintenance preflight (replicas stopped, read-only)

```bash
SYNQDRIVE_BILLING_PRICEBOOK_MAINTENANCE_PREFLIGHT=1 \
  bash backend/scripts/ops/billing-pricebook-production-preflight-readonly.sh
```

## Fail-closed shutdown (HOLD exit 47)

`billing_pricebook_cutover_verify_shutdown_complete` / `assert_replicas_stopped` return **HOLD** (not PASS) when:

- the caller is not root-via-`sudo` from an allowed operator (`SYNQDRIVE_BILLING_CUTOVER_ALLOWED_OPERATORS`, default `synqdrive-admin`); test-only skip requires `BILLING_CUTOVER_TEST_HARNESS=1`
- `pm2` is missing, the root PM2 daemon is not running, `jlist` fails, or **replicas are absent from the queried PM2 home** (wrong principal)
- the legacy mutators manifest is missing/empty

and **FAIL** (exit 1) when any replica runs under the root or operator PM2 home, or API ports 3001/3002 are listening.

Documented legacy in-process writers: `billing-pricebook-cutover-legacy-mutators.manifest`.

## Owner gates — official commercial production launch

These gates apply to the **official commercial production launch** (first commercial activation: LIVE Stripe, billing workers, commercial pricebook consumption, customer-facing paid usage). They are **separate** from the cutover authorization gates above and are **not** satisfied by a technical deploy, a merged PR or a green CI gate.

| Gate | Requirement | Status |
|------|-------------|--------|
| **OD-OFFSITE-BACKUP** | A **verified offsite backup** must exist **before** the official commercial production launch. “Verified” means all of: (1) offsite sync armed on the production host with a scheduled job (`vps-install-offsite-backup-cron.sh`, `offsite-backup.env`; see [`MASTER_ADMIN_OFFSITE_BACKUPS_2026-07-26.md`](../../MASTER_ADMIN_OFFSITE_BACKUPS_2026-07-26.md)); (2) `vps-verify-offsite-backups.sh` passes against the offsite target; (3) a **key-holder restore drill** of a recent offsite `*.dump.gpg` (decrypt with the offline private recovery key, `pg_restore` into an isolated database, never production) is filed as evidence. Closes knowledge gap `PAD-GAP-005`. | **OPEN — launch-blocking** |

**Alpha-phase Owner decision (2026-12-21):** during the Alpha phase (no official commercial production launch yet) the Owner **defers offsite backup** and **accepts the risk of unrecoverable data loss if the single production VPS is lost** (local backups share the host; only provider-level VM backups exist off-host, outside SynqDrive control and unverified). This acceptance covers the Alpha-phase production deploy only and **expires at the official commercial production launch**. It does not waive `OD-OFFSITE-BACKUP`, does not authorize any deploy or activation, and must be re-confirmed if the Alpha scope changes (for example paying customers, regulated or contractual data-retention obligations).

## Validation (repository)

```bash
bash backend/scripts/ops/billing-pricebook-cutover-executor.contract.selftest.sh
cd backend && npx jest src/modules/billing/pricebook-cutover-503.contract.spec.ts
bash backend/scripts/test/billing-pricebook-cutover-backup-restore-rehearsal.sh  # disposable PG
BILLING_CUTOVER_REQUIRE_NGINX=1 bash backend/scripts/test/billing-pricebook-cutover-nginx-barrier-rehearsal.sh
BILLING_CUTOVER_REQUIRE_NGINX=1 bash backend/scripts/test/billing-pricebook-cutover-executor-rehearsal.sh
```