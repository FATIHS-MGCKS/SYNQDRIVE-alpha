# Billing pricebook — controlled production cutover runbook (repository)

| Field | Value |
|-------|-------|
| Status | **PREPARATION** — execution requires Owner gates (OD-RELEASE-AUTH, OD-P3-CUTOVER, DSRG deploy instruction) |
| Contract | [`LOCK_NAMESPACE_AND_SERIALIZATION.md`](../contracts/LOCK_NAMESPACE_AND_SERIALIZATION.md) |
| External barrier evidence | [`BILLING_PRICEBOOK_EXTERNAL_BARRIER_2026-12-20.md`](../../dsrg/evidence/BILLING_PRICEBOOK_EXTERNAL_BARRIER_2026-12-20.md) |
| Terminal closure | [`BILLING_CUTOVER_TERMINAL_CLOSURE_2026-12-20.md`](./BILLING_CUTOVER_TERMINAL_CLOSURE_2026-12-20.md) |

## T1 binding rule

**Canonical rolling deploy is forbidden** for the first billing pricebook cutover while P2–P5 migrations are pending or `SYNQDRIVE_BILLING_PRICEBOOK_FIRST_CUTOVER_ARMED=true`.

- **Accidental guard:** `vps-deploy-release.sh` calls `billing_pricebook_cutover_assert_canonical_rolling_deploy_allowed` after clone (exit **43** when blocked).
- **Intended path:** `vps-billing-pricebook-cutover-release.sh` with `SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_NO_ROLLING=1`.

## Phase map (scripted segments)

| Phase | Action | Entry |
|-------|--------|-------|
| **P0** | Read-only preflight | `billing-pricebook-production-preflight-readonly.sh` |
| **P1** | **External** CUTOVER-503 (old binaries) | `billing-pricebook-cutover-external-barrier-enable.sh` |
| **P2** | Drain + `pm2 stop` + shutdown verify (HOLD-gated) | `SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_PHASE=shutdown` |
| **P3** | Backup (inside deploy) + migrate/build/boot, **no** `current` switch | `SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_PHASE=deploy` + ACK |
| **P4** | Promote `current` + sequential replica A→B + P4B16 | `SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_PHASE=promote` or `full` |
| **P5** | G01 / smoke / open mutations | Operator checklist (not automated) |
| **P7** | Disable external barrier + draining flag | `billing-pricebook-cutover-external-barrier-disable.sh` |

### Maintenance preflight (replicas stopped)

```bash
SYNQDRIVE_BILLING_PRICEBOOK_MAINTENANCE_PREFLIGHT=1 \
  bash backend/scripts/ops/billing-pricebook-production-preflight-readonly.sh
```

### Full scripted lifecycle (single entry)

```bash
SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_RELEASE_ACK=YES \
SYNQDRIVE_REQUESTED_DEPLOY_SHA=<40-char CI-certified SHA> \
SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_PHASE=full \
bash backend/scripts/ops/vps-billing-pricebook-cutover-release.sh
```

**P1 external barrier is operator-invoked before P3** when production still runs pre-barrier binaries.

## Fail-closed shutdown (HOLD exit 47)

`billing_pricebook_cutover_verify_shutdown_complete` returns **HOLD** (not PASS) when:

- Operator user is not `synqdrive-admin` (override: `SYNQDRIVE_BILLING_PRICEBOOK_CUTOVER_SKIP_OPERATOR_USER_CHECK=1` for CI only)
- `pm2` missing, `jlist`/`describe` fails, or replica status is ambiguous
- Legacy mutators manifest missing/empty
- API ports 3001/3002 still listening

Documented legacy in-process writers: `billing-pricebook-cutover-legacy-mutators.manifest`.

## Validation (repository)

```bash
bash backend/scripts/ops/billing-pricebook-cutover-executor.contract.selftest.sh
cd backend && npx jest src/modules/billing/pricebook-cutover-503.contract.spec.ts
bash backend/scripts/test/billing-pricebook-cutover-backup-restore-rehearsal.sh  # disposable PG
```