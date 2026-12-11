# MOI P0 — GitHub infrastructure audit

**Repository:** `FATIHS-MGCKS/SYNQDRIVE-alpha`  
**Audit time:** 2026-12-11 (API + `gh` CLI from Cloud Agent integration)

## Access boundaries

| API surface | Result |
|-------------|--------|
| `GET /repos/{owner}/{repo}` | **OK** — repo metadata |
| `GET /repos/{owner}/{repo}/rulesets/{id}` | **OK** — ruleset JSON |
| `GET /repos/{owner}/{repo}/branches/main/protection` | **403** — "Resource not accessible by integration" |
| `GET /user` (authenticated user) | **403** |
| GitHub subscription plan / billing tier | **Not available** via this token |

Facts below are **verified** only where cited; other settings are **UNKNOWN** to this audit.

## Repository metadata (verified)

```json
{
  "owner_type": "User",
  "visibility": "public",
  "private": false,
  "default_branch": "main",
  "allow_auto_merge": false,
  "allow_update_branch": false,
  "allow_squash_merge": true,
  "allow_merge_commit": true,
  "allow_rebase_merge": true,
  "delete_branch_on_merge": false,
  "web_commit_signoff_required": false
}
```

## Rulesets (verified)

| id | Name | Enforcement | Notable rules |
|----|------|-------------|---------------|
| 24107763 | `main-required-checks` | **active** | `deletion`, `non_fast_forward`, `required_status_checks` → **`S4A PostgreSQL integration`**; **strict policy false** |

**Implications:**

- Up-to-date requirement is **not** enforced via this ruleset for the listed check (and may differ for other checks not visible here).
- Cannot confirm whether **`CI gate (all critical jobs)`** is required at merge time via API alone.

## Native GitHub Merge Queue eligibility

| Criterion | Assessment |
|-----------|------------|
| Owner is **personal account** (not org) | **Verified** |
| Workflow `merge_group` support in repo | **Absent** (0 matches in `.github/workflows`) |
| Merge queue UI / settings | **Not queried** (no API access) |
| GitHub product requirement | Merge queues require **GitHub Team / Enterprise** for most production uses; **not available on all personal-account plans** |

**MOI verdict:** **`LIKELY_INELIGIBLE` or `REQUIRES_OWNER_PLAN_CONFIRMATION`** — treat Option A as blocked until Owner confirms GitHub plan and enables merge queue on `main` with required checks migrated to `merge_group` jobs.

## Merge methods

All three GitHub merge strategies enabled. Observed merges: **squash** (inferred from single-parent attestation patterns on dashboard/hm closeout).

## Auto-merge

**Disabled** at repository level (`allow_auto_merge: false`). No `auto_merge` field set on incident PRs.

## CI / Actions (verified patterns)

| Topic | Finding |
|-------|---------|
| Workflow count | 34 YAML workflows |
| Critical aggregate gates | Vehicle Detail + Legal Documents → job name **`CI gate (all critical jobs)`** |
| Deploy gate script | `backend/scripts/ops/deploy-ci-gate.mjs` — checks check-runs named `CI gate (all critical jobs)` on exact SHA |
| `merge_group` | **Not used** |
| Typical concurrency | `group: <workflow>-ci-${{ github.ref }}`, **`cancel-in-progress: true`** on PRs |
| Path filters | Many workflows scoped; backend-wide PRs still trigger **large** matrices |
| Runner | `ubuntu-latest` (GitHub-hosted) — org concurrency limits **not visible** |

## Identities and permissions (partial)

| Identity | Observed capability |
|----------|---------------------|
| Cloud Agent / `gh` integration | Read repo, rulesets, PRs, checks, Actions runs; **not** branch protection admin |
| `cursor[bot]` | **Merge** PRs (#2594, #2613) — implies bypass or satisfied rules for those merges |
| Cursor Cloud Agents | Push branches `cursor/*`; commit as `cursoragent` |

**Token restrictions:** cannot verify PAT/App permission ceilings or whether merge used bypass allowance.

## GitHub Event / wake capabilities (honesty)

`gh event listen` hints in CLI output state event subscriptions may be **preview** and **not enabled for all accounts**. Cursor **`cursor-subscriptions`** MCP can subscribe to PR CI events — **detection** path exists; **autonomous agent resume** requires Cloud Agent platform scheduling (follow-up messages / subscriptions), **not** proven as durable merge-queue recovery in this audit.