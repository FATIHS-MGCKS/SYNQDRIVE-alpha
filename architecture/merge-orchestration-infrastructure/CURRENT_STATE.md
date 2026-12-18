# MOI — current state (verified 2026-12-13)

## Runtime status: **RETIRED_NOT_ACTIVATED**

**Owner decision:** [`decisions/DECISION_MOI_RETIREMENT_2026-12-13.md`](decisions/DECISION_MOI_RETIREMENT_2026-12-13.md) — custom merge orchestration **stopped** on `main` after retirement PR merge. **Normal Mode never activated.** Historical Lite implementation and evidence remain archived; admitted plan pin `cfc7875d6` body **not edited**.

**Retained operational surfaces:**

| Pillar | Status |
|--------|--------|
| Cursor Projects Coordinator **V1.1** | **ACTIVE** |
| Ledger fragments + `moi-governance-validate.yml` (MCE V1.4 shared bundle; job names `moi-ledger-validate`, render, security, certification) | **ACTIVE** |
| CI governance (`workflow-supersede-policy`, credential audit, retired-workflow scan) | **ACTIVE** |

**Retired (fail-closed):** merge integration, admission, watchdog reconcile, App auth, integration candidate certify, live queue certify, merge validate — see retired workflow stubs; runtime scripts call `assertMoiRuntimeAllowed`.

**Coordinator V1.2:** MOI hooks in `p1/GOVERNANCE_V1_2_PROPOSAL.md` superseded by [`COORDINATOR_GOVERNANCE_V1_2_SIMPLIFIED_PROPOSAL.md`](../platform-reorientation/COORDINATOR_GOVERNANCE_V1_2_SIMPLIFIED_PROPOSAL.md) (**PROPOSED**, Owner-only activation).

---

**Historical epistemic baseline (pre-retirement):** P0/P1/P1R/Lite Master Plan **MERGED**; [**Owner admission**](MOI_LITE_OWNER_ADMISSION_RECORD.md) #2643; LITE-01…04 #2648–#2656; terminal audit **VERDICT_B**; #2683 cert honesty @ `2e95c9e7b`. Live shadow #2664 **accepted** (not to be repeated). Evidence under `evidence/MOI_LITE_*` and `evidence/live-shadow-*` preserved.

## Executive summary

Parallel Cursor Projects already run on `main` with **behavioral** Coordinator V1 merge sequencing (§8–§9) but **no technically enforced** central merge admission queue. Incident PRs show a recurring pattern: **green CI on a stale PR HEAD** while **GitHub mergeability is `dirty`** (ledger conflicts) or **`blocked`** (CI/base drift), plus **high `main` churn** (~19 commits in ~36h) that repeatedly invalidates exact-HEAD certification.

There is **no** native merge queue integration (`merge_group` absent from workflows). Repository settings show **`allow_auto_merge: false`**, **`allow_update_branch: true`** (verified API 2026-12-13; O-08 target), merges performed by **`cursor[bot]`** and Owner on open PRs without mutex.

## Governance stack (enforced vs behavioral)

| Mechanism | Source | Enforcement class |
|-----------|--------|-------------------|
| Exact-HEAD CI before merge | Coordinator §8; workstream plans | **Behavioral** (agent obligation); partially **observable** (GitHub checks on HEAD) |
| Autonomous merge preconditions | Coordinator §9; per-plan `merge authorization` | **Behavioral**; default merge auth **DENIED** |
| Mandatory deploy CI gate | `deploy-ci-gate.mjs`, DSRG, AGENTS.md | **Script-enforced** on deploy path only (not merge) |
| Branch protection / rulesets | GitHub | **Partially verified** — classic protection API **403**; ruleset `main-required-checks` visible |
| Progress ledger append-only | Architectur-Updates / AGENTS.md | **Behavioral**; conflicts are **git merge** conflicts |
| Independent review | Coordinator §7 | **Behavioral** |
| Production deploy | DSRG | **Script + env gate** (`CLOUD_AGENT_OWNER_DEPLOY_AUTHORIZED`) |
| Merge orchestration queue | — | **Not implemented** |

## GitHub repository (verified)

| Attribute | Value |
|-----------|-------|
| Owner type | **User** (`FATIHS-MGCKS`) |
| Visibility | **Public** |
| Default branch | `main` |
| `allow_squash_merge` / `merge_commit` / `rebase_merge` | **true** / **true** / **true** |
| `allow_auto_merge` | **false** |
| `allow_update_branch` | **true** (API-verified 2026-12-13; aligns with O-08 configuration target) |
| `delete_branch_on_merge` | **false** |
| Open PR count (issues API) | **919** open issues (includes PRs) |

## Ruleset visibility (API-verified, incomplete)

Active ruleset **`main-required-checks`** (id `24107763`):

- Targets default branch (`~DEFAULT_BRANCH`)
- Rules: deletion blocked, non-fast-forward blocked
- Required status check context: **`S4A PostgreSQL integration`** only (integration_id `15368`)
- **`strict_required_status_checks_policy`: `false`** (branches need not be up-to-date with `main` for that check)

**Gap:** Documentation and deploy tooling treat **`CI gate (all critical jobs)`** (Vehicle Detail + Legal Documents workflows) as the canonical gate. The visible ruleset does **not** list that context. Full branch-protection configuration may include additional rules not returned to this integration (**403** on `GET .../branches/main/protection`).

## CI architecture (merge-relevant)

- **34** workflow files under `.github/workflows/`; **no** `merge_group` trigger anywhere.
- Canonical critical gate job name: **`CI gate (all critical jobs)`** in `vehicle-detail-production-readiness.yml` and `legal-documents-production-readiness.yml`.
- Typical PR path-filtered workflows + **full matrix** on broad backend/frontend changes → **large fan-out** per push (Billing #2615 showed **143** Actions runs on branch at audit time).
- **Concurrency:** most PR workflows use `cancel-in-progress: true` per ref → new pushes **cancel** in-flight CI on same branch.
- **`main` push:** Trip FSM workflow documents `cancel-in-progress: false` on `main` (queued, not cancelled) — other workflows vary.

## Merge actors (verified)

| Actor | Role |
|-------|------|
| `FATIHS-MGCKS` | Owner; PR author |
| `cursoragent` / Cursor Agent | Commit author on agent branches |
| `cursor[bot]` | **Merged** [#2613](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2613), [#2594](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2594) (2026-12-11) |

No repository-native mutex prevents concurrent `cursor[bot]` merges if multiple PRs are mergeable.

## Incident PR snapshot @ audit (2026-12-11 ~19:30 CET)

| PR | State | `mergeable_state` | Notes |
|----|-------|-------------------|-------|
| [#2594](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2594) | **MERGED** | — | Merged 12:16 CET; was `dirty` before rebase per HM audit |
| [#2595](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2595) | **OPEN** | **`dirty`** | Base still `78c8fb5f5`; **~19 commits** behind current `main` |
| [#2613](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2613) | **MERGED** | — | Merge `c548fda38`; ledger markers on `main` fixed in #2619 |
| [#2615](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2615) | **OPEN** | **`blocked`** | Mergeable `true`; CI in progress / gates pending |
| [#2617](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2617) | **MERGED** | — | Merge on `main` @ `dbe573fb31bca03c701ed3fd53205ac3270a551f` (2026-12-11) |

## Coordinator V1.1 status (reconciled 2026-12-11)

| Dimension | Status |
|-----------|--------|
| PR [#2617](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2617) merge on `main` | **VERIFIED** @ `dbe573fb31bca03c701ed3fd53205ac3270a551f` |
| Activation closeout [#2627](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2627) | **VERIFIED** @ `f223169f51c83190b63f477a1cffa677314f796b` |
| §17–§23 binding lifecycle on `main` | **`ACTIVE`** (coordinator header + §15.2) |
| Evidence | [`CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_1_ACTIVATION_CLOSEOUT_2026-12-11.md`](../platform-reorientation/evidence/CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_1_ACTIVATION_CLOSEOUT_2026-12-11.md) |
| MOI technical merge queue | **Not implemented** (unchanged) |

## Owner decisions (binding target — 2026-12-11)

| Item | Value |
|------|-------|
| MOI-OD-001 … MOI-OD-015 | **APPROVED** (modified options C+/B+/A+/A++) — see [`decisions/MOI_OWNER_DECISION_REGISTER.md`](decisions/MOI_OWNER_DECISION_REGISTER.md) |
| LITE-01 implementation | **AUTHORIZED** (admission record) |
| MOI-P2 full master plan | **SUPERSEDED** by Lite Hybrid |
| MOI runtime / Normal Mode | **NOT ACTIVE** |
| Event ledger fragments | **IMPLEMENTED** (pilot workstream `MOI`; validators in CI) |
| Coordinator V1.1 | **ACTIVE** on `main` ([#2617](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2617) + closeout [#2627](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2627)) |
| Coordinator V1.2 (MOI binding) | **PROPOSED only** — not activated in P0 |
| Additional budget | **EUR 0** |

## P0 boundaries honored

No product code, workflow, branch-protection, or permission changes in this workstream phase. Consolidation is **docs-only**.