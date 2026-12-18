# MCE V1.4 — Independent technical review

| Field | Value |
|-------|--------|
| **Operation** | `SYNQDRIVE_MCE_V1_4_GOVERNANCE_CI_DEDUPLICATION` |
| **Date** | 2026-12-18 |
| **Reviewer role** | Independent technical review (no merge) |
| **PR** | [#2805](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2805) |
| **Head branch** | `cursor/mce-v1-4-governance-ci-dedup-b2f6` |
| **Exact HEAD** | `da093e5fbe3057a91046d3c94c47425ad0d0ae7b` |
| **Base (`main`)** | `d5d41be8e0dd286a4b660c3eae0b92d3449f1434` |
| **PR merge ref exercised by CI** | `22754db85b15ed9cf435f93b24487ba89c29c34d` |

## Scope reviewed

- `.github/workflows/moi-governance-validate.yml` versus deleted `moi-ledger-validate.yml`, `moi-security-validate.yml`, `moi-certification-validate.yml`, `moi-ledger-render.yml` (triggers, `pull_request` / `push` / `workflow_dispatch`, job `name:` identities)
- `architecture/scripts/moi/moi-governance-ci-bundle.mjs` and `moi-governance-ci-gate.mjs`
- `#2757` post-merge push layer-(a) (`moi-ledger-pr-policy.mjs` unchanged)
- MOI runtime retirement (no reactivation)
- MCE classifier dogfood path update in `architecture/scripts/mce/mce-ci-diff-classifier.mjs`
- Exact-HEAD GitHub Actions run [50280034405](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50280034405)

Local validators on this HEAD: `moi-ledger-pr-policy` → `fragments-only`; `moi-ledger-validate --layer-a-only` OK (108/108); `moi-security-validate` OK; `verify-moi-runtime-retired` OK; bundle + four gate scripts OK locally; `moi-governance-ci-bundle.test.mjs`, ledger/policy/hotfix tests, and `mce-ci-diff-classifier.test.mjs` PASS.

## Findings

| # | Check | Result |
|---|-------|--------|
| T1 | Four deleted workflow triggers consolidated into one `MOI governance validate` workflow | PASS (structure) |
| T2 | Mandatory job `name:` identities preserved: `moi-ledger-validate`, `moi-security-validate`, `moi-certification-validate`, `moi-ledger-render (dry-run)` | PASS |
| T3 | `workflow_dispatch` present (legacy render workflow had it; consolidated workflow keeps it) | PASS |
| T4 | PR + `main` push path filters equal the **union** of the four deleted workflows | **HOLD** |
| T5 | Shared bundle actually executes ledger validate + unit tests, security validate, and PR render dry-run once | PASS locally and in `governance-core` logs |
| T6 | Gate jobs emit preserved check identities from shared results | **HOLD** — exact-HEAD CI cannot download results |
| T7 | `#2757` `moi-ledger-pr-policy.mjs` unchanged; push/`pull_request` `resolveValidateMode`; fragments-only → `--layer-a-only` | PASS |
| T8 | Render dry-run skipped on `push` (legacy `moi-ledger-render.yml` had no `push` trigger) | PASS (bundle logic) |
| T9 | MOI runtime remains RETIRED; remaining `moi-*.yml` files are retired stubs; new workflow `permissions: contents: read` | PASS |
| T10 | MCE classifier dogfood path updated from deleted ledger/certification workflows to `moi-governance-validate.yml` | PASS |
| T11 | Exact-HEAD mandatory governance checks green | **HOLD** |

### HOLD-1 — Hidden results artifact is not uploaded; preserved checks fail closed

`moi-governance-ci-bundle.mjs` writes `architecture/scripts/moi/.moi-governance-ci-results.json`. The workflow uploads that path with `actions/upload-artifact@v4` and does **not** set `include-hidden-files: true`.

Exact-HEAD `governance-core` log ([job 155083703883](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50280034405/job/155083703883)):

- Bundle succeeded: `policy_mode=fragments-only`, ledger layer (a) 108/108, unit tests PASS, `moi-security-validate` OK, render dry-run executed.
- Upload inputs resolved as `include-hidden-files: false` and `if-no-files-found: warn`.
- Warning: `No files were found with the provided path: architecture/scripts/moi/.moi-governance-ci-results.json. No artifacts will be uploaded.`
- Run artifacts API: `total_count=0`.
- `governance-core` still concluded **success** because the later fail step only inspects `steps.bundle.outcome`, not artifact upload.

`moi-ledger-validate` gate ([job 155087711575](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50280034405/job/155087711575)) failed:

```
Unable to download artifact(s): Artifact not found for name: moi-governance-ci-results
```

The other three gate jobs use the same download step. At review time they were still queued; they cannot succeed without that artifact. Local gate execution succeeds only because the results file is present on disk.

This is a merge blocker: preserved mandatory check identities are red on the candidate SHA even though the shared validators themselves passed.

Required repair (not applied in this review): write/upload a non-hidden results path **or** set `include-hidden-files: true`; fail `governance-core` when upload finds no files (`if-no-files-found: error`).

### HOLD-2 — Trigger coverage is not the union of the deleted workflows

PR claim / final report: `TRIGGER_COVERAGE_PRESERVED=union(PR_paths); union(main_push_paths)`.

Path-filter comparison against `origin/main` workflow files, evaluated on tracked repository paths:

**`pull_request` gaps (11 paths):** edits limited to remaining or deleted `.github/workflows/moi-*.yml` files other than `moi-governance-validate.yml` no longer fire governance CI. Legacy `moi-security-validate.yml` used `.github/workflows/moi-*.yml`. A PR that only mutates a retired MOI workflow (for example reintroducing write permissions or `MOI_APP_PRIVATE_KEY`) would previously have run `verify-moi-runtime-retired.mjs` via `moi-security-validate`. After this change that dedicated security check does not start.

**`push` to `main` gaps (56 paths):** legacy `moi-ledger-validate.yml` push filter was `architecture/scripts/moi/**`. The new push filter lists a subset (`moi-ledger-*`, `ledger-*`, `workflow-*`, selected security/certification scripts, `moi-governance-ci-*`). Uncovered examples include `moi-ledger-pr-policy` is covered by `moi-ledger-*`, but `mce-ledger-hotfix-policy.test.mjs`, `moi-runtime-retired-guard.test.mjs`, `architecture/scripts/moi/.gitignore`, and retired-runtime scripts are not. Legacy security push also included `.github/workflows/moi-*.yml`.

Ledger fragment / `PROGRESS_LEDGER.md` / reconcile-admission / `architecture/scripts/moi/**` **PR** coverage is present (PR filter uses `architecture/scripts/moi/**` and `ledger/**`). The HOLD is specifically the claimed union, including workflow-file security coverage and `main` push coverage of the full `moi/**` tree.

### HOLD-3 — `moi-certification-validate` identity no longer means the certification chain passed

Legacy `moi-certification-validate.yml` ran `moi-certification-validate.mjs`: policy → `moi-ledger-validate` → `verify-moi-runtime-retired` → `moi-security-validate`. Failure of ledger or security failed the certification check.

`moi-governance-ci-bundle.mjs` marks `moi-certification-validate` **pass** as soon as `resolveValidateMode()` succeeds, **before** ledger/security/render run. If ledger or security later fail, the certification gate can still emit OK from the shared JSON. Job name preservation is therefore not semantic preservation of that check.

On this PR the CI failure mode is HOLD-1 (missing artifact), so this semantic gap was not the observed red check. It remains a correctness defect for the preserved certification identity.

## Passing observations (non-blocking relative to HOLD)

- Deleted files: the four legacy governance workflows are absent on HEAD; no parallel `pull_request` fires for those workflow names.
- `#2757`: `git diff origin/main...HEAD -- architecture/scripts/moi/moi-ledger-pr-policy.mjs` is empty. Bundle imports `resolveValidateMode` and applies `--layer-a-only` for `fragments-only`. Exact-HEAD CI bundle log: `moi-ledger-validate: OK layer=a fragments=108 events=108`. Push simulation `GITHUB_EVENT_NAME=push` with `origin/main..HEAD` resolved `fragments-only`. Hotfix tests `push mode: two sequential fragment-only commits resolve fragments-only` PASS.
- Render: `includeRender()` is true only for `pull_request` and `workflow_dispatch`. Gate treats `skip` as success, matching “render check did not run on push.”
- Runtime: remaining MOI workflows (`moi-merge-admission.yml`, `moi-merge-integration.yml`, `moi-reconcile.yml`, `moi-app-auth-validate.yml`, `moi-integration-candidate-certify.yml`, `moi-live-queue-certify.yml`, `moi-merge-validate.yml`) stay `workflow_dispatch` fail-closed stubs. New workflow requests `contents: read` only. `moi-security-validate.mjs` still chains `verify-moi-runtime-retired.mjs`.
- Classifier: `DOGFOOD_PATH_PREFIXES` now lists `.github/workflows/moi-governance-validate.yml`. Local classify of that path returns `full` / `dogfood_classifier_or_workflow_change`. Exact-HEAD classifier CI returned `p2b5_matrix=full` with reason `workflow_change:.github/workflows/moi-certification-validate.yml` (deleted workflow still forces full via the generic `.github/workflows/` rule). Classifier unit tests PASS.
- Concurrency: `moi-governance-validate-${{ github.ref }}` with `cancel-in-progress: true` satisfies the supersede policy scanner.
- Branch protection reference JSON was not modified.

## Exact-HEAD CI snapshot (review time)

| Check | Conclusion |
|-------|------------|
| `governance-core (shared bundle)` | success (bundle OK; artifact upload warned and uploaded nothing) |
| `moi-ledger-validate` | **failure** (artifact not found) |
| `moi-security-validate` | queued at review close; same download step as the failed ledger gate |
| `moi-certification-validate` | queued at review close; same download step |
| `moi-ledger-render (dry-run)` | queued at review close; same download step |
| `MCE registry diff classifier` | success (`full`) |
| `S4A PostgreSQL integration` | success |

`FINAL_REPORT` after-metrics in `MCE_V1_4_GOVERNANCE_CI_DEDUPLICATION_FINAL_REPORT.md` remain TBD; this review does not treat unmeasured post-change CI reduction as proven.

## Verdict

**HOLD** — do not merge `da093e5fbe3057a91046d3c94c47425ad0d0ae7b`.

Blocking items: (1) hidden results artifact is skipped by `upload-artifact@v4`, so preserved gate checks fail on exact HEAD; (2) path filters are not the union of the deleted workflows, including retired `moi-*.yml` security coverage; (3) `moi-certification-validate` is marked pass on policy success alone.

`#2757` policy file and push layer-(a) selection, MOI runtime retirement, preserved job names, and the classifier dogfood path update are otherwise consistent with the stated operation. Those passes do not override the HOLD items.
