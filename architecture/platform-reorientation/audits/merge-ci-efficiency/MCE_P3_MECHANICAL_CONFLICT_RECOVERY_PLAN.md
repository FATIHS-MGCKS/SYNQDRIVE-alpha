# MCE-P3 — Mechanical conflict recovery (minimal)

**Owner decisions:** OD-MCE-P0-01, P0-03 (**ADOPTED**). **Complements:** P1 ledger decoupling. **Does not:** replace Coordinator judgment on merge order or foreign-branch policy.

## Goal

Idempotent, **local** recovery for recurring mechanical conflicts on admitted workstream branches:

- `architecture/platform-reorientation/PROGRESS_LEDGER.md` (frozen + generated zones)
- `backend/package.json` / `package-lock.json` (and frontend locks when in scope)
- `backend/scripts/ops/contracts/production-database-guard-bundle.manifest.sha256` (and related guard manifests)

**No** new services. Script(s) under `architecture/scripts/mce/` invoking existing `moi-ledger-*.mjs` and documented npm/regen commands.

## Planned deliverable (implementation PR — not this plan)

| Artifact | Purpose |
|----------|---------|
| `architecture/scripts/mce/mechanical-conflict-recover.sh` | Single entry: `--mode ledger\|locks\|guard\|all` |
| `architecture/scripts/mce/mechanical-conflict-recover.spec.sh` | Negative / dry-run tests |

## Algorithm — ledger (`--mode ledger`)

**Preconditions:** P1 policy active or `--force-legacy` for incident recovery only.

1. `git fetch origin main`
2. `MERGE_BASE=$(git merge-base HEAD origin/main)`
3. If `PROGRESS_LEDGER.md` conflict or branch edited frozen zone:
   - Checkout **frozen snapshot** from `origin/main` (between `MOI_LEDGER_FROZEN_SNAPSHOT_*` markers).
   - Keep branch fragments under `ledger/events/**` (union with `main`; resolve duplicate `event_id` → **fail**).
4. `node architecture/scripts/moi/moi-ledger-validate.mjs` — **must pass**.
5. `node architecture/scripts/moi/moi-ledger-render.mjs` (dry-run on branch; `--write` only when preparing reconcile commit).
6. Emit instructions for Coordinator: single commit or separate reconcile PR.

**Idempotence:** Second run with clean tree → no-op exit 0.

## Algorithm — locks (`--mode locks`)

1. For conflicted `package-lock.json`: take union strategy per team convention — **default: accept `main` lock + `npm ci` in backend/frontend** to regenerate if package.json merged.
2. Never delete dependency entries without matching `package.json` merge resolution.

## Algorithm — guard manifest (`--mode guard`)

1. If `production-database-guard` paths changed in PR, run documented regen from `backend/package.json` test list (as #2727 PR body cites).
2. Verify `production-database-guard.yml` would trigger.

## Incident PR application (order OD-MCE-P0-03)

| PR | Branch | Recovery |
|----|--------|----------|
| [#2732](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2732) | `cursor/hm-p3d-independent-reviews-29cb` | `ledger` — preserve HM merged rows from `main`; keep review evidence paths |
| [#2727](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2727) | `cursor/master-dashboard-p6-pr5-backup-recoverability-86b3` | `ledger` + `guard` (+ `locks` if needed) |
| [#2717](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2717) | `cursor/billing-kpi-pr2-financial-kpis-c433` | `ledger` last — retain BILLING-KPI fragments; **never** restore stale HM row deletions |

**Foreign branch writes:** only **owning workstream agents** with admission; MCE planning worker **does not** push to these branches.

## Tests (planned)

| Test | Expected |
|------|----------|
| Synthetic ledger conflict fixture | Recover → validate OK |
| Branch with invalid fragment schema | **FAIL** validate (no silent strip) |
| Double-run recover | Idempotent exit 0 |
| Wrong workstream fragment path | `moi-ledger-validate` ownership **FAIL** |
| `--dry-run` | No working tree change |

## Rollback

Remove script; recovery returns to manual Coordinator playbook (Option B in P0 audit).

## Metrics

| Indicator | Target |
|-----------|--------|
| Mean time to clear `PROGRESS_LEDGER.md` merge conflict | Decrease vs Dec-2026 incident baseline |
| Post-recovery `moi-ledger-validate` pass rate | **100%** before push |