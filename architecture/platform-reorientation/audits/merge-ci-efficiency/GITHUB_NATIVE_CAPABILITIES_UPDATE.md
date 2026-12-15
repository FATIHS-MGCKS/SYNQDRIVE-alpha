# GitHub native capabilities — MCE planning update

**Supersedes (for MCE):** read-only sections in [`GITHUB_NATIVE_CAPABILITY_MATRIX.md`](GITHUB_NATIVE_CAPABILITY_MATRIX.md) with **Owner UI export** steps for UNKNOWN admin state.

**Constraint:** No new GitHub apps, no merge queue product spend, no rules changes in **this planning PR**.

## Repository-visible state (@ planning baseline)

| Capability | Status | Evidence |
|------------|--------|----------|
| P2B.5 `ci-gate` on PR head | **ACTIVE** | `master-dashboard-certification.yml` checks out `github.event.pull_request.head.sha` |
| Auto-merge on incident PRs | **OFF** | API `auto_merge: null` on #2717/#2727/#2732 |
| MOI merge-integration / queue workflows | **RETIRED** | Not in PR fan-out |
| Branch protection JSON | **UNKNOWN** | Not exposed to agent token |
| Merge queue eligibility | **UNKNOWN** | Historical MOI Lite: likely ineligible on personal Free — **not re-verified** |

## Owner UI — export branch protection / rulesets (OD-MCE-P0-04)

1. GitHub → **Settings** → **Branches** → rule for `main` (or **Rulesets** if enabled).
2. Export or copy JSON / screenshot of:
   - Required status checks (names must match Actions check names, e.g. `CI gate (Master Dashboard certification)`).
   - Require branches up to date before merging.
   - Allow auto-merge / merge queue flags.
3. Save redacted artifact under `architecture/dsrg/evidence/` (e.g. `GITHUB_MAIN_BRANCH_PROTECTION_EXPORT_2026-12-15.json`).
4. Link filename in next MCE implementation PR + Coordinator merge checklist.

**Do not** commit secrets, bypass lists with tokens, or org billing identifiers.

## Merge queue / auto-merge (optional future — implementation gated)

| Step | Owner action | MCE role |
|------|--------------|----------|
| Confirm plan includes merge queue | Billing / repo settings | **UNKNOWN** until export |
| Enable auto-merge on repo | Settings → General | Document only; no agent toggle |
| Map required checks | Must include `ci-gate` + admitted mandatory workflows | Update [`MCE_P2_CI_WORKFLOW_INVENTORY.md`](MCE_P2_CI_WORKFLOW_INVENTORY.md) |

## Exact-HEAD compatibility

| Pattern | Compatible with Owner decisions |
|---------|--------------------------------|
| Certify PR head before merge | **YES** — required |
| Rebase / update branch → re-run CI | **YES** — Coordinator §17.3 |
| Merge queue group SHA | **YES** if checks re-run on group head |
| Skip checks via admin bypass | **OUT OF SCOPE** — not part of MCE |

## Read-only inspection performed in planning

- [`list_workflows`](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions) count cross-check: **56** active workflows (P0 baseline).
- PR API fields on #2717, #2727, #2732 @ 2026-12-15 ~16:00 Europe/Berlin.
- No `gh api` rulesets call (token scope **UNKNOWN**); Owner export still required.