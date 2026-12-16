# MCE-P3 mechanical recovery playbook

**Tool:** `bash architecture/scripts/mce/mechanical-conflict-recover.sh`

| Mode | When |
|------|------|
| `--mode ledger` | `PROGRESS_LEDGER.md` merge-tree / stale frozen snapshot |
| `--mode locks` | `backend/package.json` divergence after rebase |
| `--mode guard` | After validated `package.json` — regen DB guard manifest |
| `--mode all` | Sequential ledger → locks → guard |

**Flags:** `--dry-run` (no writes), `--write-ledger` (reconcile render commit), `--force-legacy` (skip P1 PR policy in validate only for incident).

## Incident order (OD-MCE-P0-03)

1. **#2732** `cursor/hm-p3d-independent-reviews-29cb` — `ledger`; fragments-only PR policy; reconcile via admission JSON if needed.
2. **#2727** — **MERGED** @ `bd4585c015…` (2026-12-15 ~16:25 Europe/Berlin); no further MCE action unless branch reused.
3. **#2717** `cursor/billing-kpi-pr2-financial-kpis-c433` — `ledger` last; preserve HM **MERGED** rows from `main`; never restore stale HM deletions.

**MCE workers do not push to foreign branches** — owning agents run this script locally, then exact-head CI.

## Coordinator checklist after recover

- [ ] `node architecture/scripts/moi/moi-ledger-validate.mjs`
- [ ] Reconcile PR adds `reconcile-admissions/{admission_id}.json` (v2) if `PROGRESS_LEDGER.md` changes
- [ ] `npm ci` verify in `backend/` when lockfiles regenerated
- [ ] Full P2B.5 / domain CI on PR head before merge