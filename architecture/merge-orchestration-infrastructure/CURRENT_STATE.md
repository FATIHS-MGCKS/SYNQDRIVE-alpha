# MOI — current state (verified 2026-12-13)

**Epistemic baseline:** P0/P1/P1R/Lite Master Plan **MERGED** on `origin/main` (Lite plan [#2637](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2637); admitted plan pin `cfc7875d6`). [**Owner admission**](MOI_LITE_OWNER_ADMISSION_RECORD.md) **MERGED** [#2643](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2643) @ `695484693e4d5d912e0aefeb522b8e8142811ac0` — **`IMPLEMENTATION_AUTHORIZATION_EFFECTIVE=YES`**. **LITE-01** **MERGED** [#2648](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2648) @ `ac207528a628045c178f444db0098d2bae84759e` (fragment store + deterministic `PROGRESS_LEDGER` generated tail + `moi-ledger-*` CI). **LITE-02** **MERGED** [#2651](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2651) @ `da980b981030f3f65014d0bceb718dc0ff07f9fd` (shadow intents + `queue: max` integration workflow). **LITE-03** **MERGED** [#2653](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2653) @ `825387c6b2d935e7b34806a6489ae74b1d1b7faa` (App requirements, ruleset profiles, kill switch scaffolding, schedule watchdog — **no** live ruleset/App install). **LITE-04** **MERGED** [#2656](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2656) @ `05dd5437d113987dd2dfa16e306e3f6229507f16` (certification package + activation runbooks **prep only**). **LITE-01…04 implementation track complete** on `main`. **Hosted shadow remediation (2026-12-13):** `git commit-tree` identity + ledger-certified integration candidate — **MERGED** [#2675](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2675) @ `ca7d98468cb8c08abba99f37093ac1b150a03ef0`; evidence [`evidence/MOI_LITE_HOSTED_RUNTIME_GIT_IDENTITY_REMEDIATION_2026-12-13.md`](evidence/MOI_LITE_HOSTED_RUNTIME_GIT_IDENTITY_REMEDIATION_2026-12-13.md). **Live shadow certification (PR #2664):** workflow run [**49121451658**](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/49121451658) — `MOI_INTEGRATION=SHADOW_ATTESTED`, artifact **16679600679**, evidence [`evidence/MOI_LITE_LIVE_SHADOW_CERTIFICATION_2026-12-13.md`](evidence/MOI_LITE_LIVE_SHADOW_CERTIFICATION_2026-12-13.md). **Mandatory gaps A–D implementation (2026-12-13):** integration candidate certify + durable `intents/` git persist + live queue certify workflow — evidence [`evidence/MOI_LITE_MANDATORY_GAPS_IMPLEMENTATION_2026-12-13.md`](evidence/MOI_LITE_MANDATORY_GAPS_IMPLEMENTATION_2026-12-13.md). **Normal Mode / Governance V1.2 NOT activated** — **Owner** steps per `NORMAL_MODE_ACTIVATION_RUNBOOK.md` (O-06…O-10 for enforcement). Direction: **Lite Hybrid A+C** + **MOI-AMD-001**. Coordinator **V1.1 ACTIVE**. **Not** production VPS audit.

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