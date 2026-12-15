# GitHub native capability matrix (read-only)

Visibility from repository content + GitHub API fields on incident PRs. **UNKNOWN** where admin settings are not exposed to the token.

| Capability | Visible in repo/API? | Compatibility with exact-HEAD certification | Notes |
|------------|----------------------|---------------------------------------------|-------|
| **Branch protection on `main`** | **UNKNOWN** | Required for enforceable gates | Not readable via `cursor-github` tools used |
| **Required check: `ci-gate` (P2B.5)** | **INFERRED** | **YES** — attestation fields in Coordinator §28 | Job name in `master-dashboard-certification.yml` |
| **Auto-merge (`enable_automerge`)** | API: `auto_merge: null` on #2717/#2727/#2732 | Compatible if ruleset lists required checks | Not enabled on incident PRs |
| **Merge queue (`merge_group`)** | **UNKNOWN** (admin) | Would re-run checks on merge group SHA | MOI Lite review: **LIKELY_INELIGIBLE** on personal Free repo (2026-12-12) — not re-verified |
| **Update branch (GitHub UI)** | Available when `mergeable` true | Triggers new CI on merge commit | #2717 `mergeable: false` blocks one-click update |
| **`allow_update_branch` by bot** | **UNKNOWN** | Coordinator recovery depends on permissions | LITE-01 roadmap mentioned admin flag |
| **Rulesets / required reviewers** | **UNKNOWN** | Independent of exact-HEAD | Owner export still cited in MOI docs |
| **Actions concurrency `queue: max`** | **DOCUMENTED** (GitHub docs) | Integration mutex without MOI | Not configured repo-wide for `main` integration today |
| **`pull_request_target`** | Present (`i18n-authority-protection.yml`) | Security-sensitive; separate from certification head | Label/actor gate |
| **CODEOWNERS** | Not assessed | **UNKNOWN** review blocking | — |
| **Fork / contributor workflows** | Owner repo PRs | Same CI fan-out | — |

## Exact-HEAD certification compatibility

| Pattern | Status |
|---------|--------|
| Certify PR **head** SHA before merge | **ACTIVE** — P2B.5 checks out `github.event.pull_request.head.sha` |
| Certify **merge** result after rebase | Requires **re-run** after `update branch` / rebase — Coordinator §17.3 |
| MOI integration candidate SHA | **RETIRED** workflow — not in critical path |
| Ledger validate on fragments | **HEAD** paths — OK for decentralized events |

## Recommendations for further inspection (Owner / admin)

1. Export branch protection / ruleset JSON for `main`.
2. Confirm whether merge queue is enabled and eligible on current GitHub plan.
3. Confirm required status checks list matches P2B.5 `ci-gate` + any mandatory path-filtered workflows.