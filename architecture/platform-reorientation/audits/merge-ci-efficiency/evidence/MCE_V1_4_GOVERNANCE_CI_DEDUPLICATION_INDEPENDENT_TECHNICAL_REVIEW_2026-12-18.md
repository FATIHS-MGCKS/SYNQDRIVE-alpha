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

---

## REREVIEW_2026-12-18

| Field | Value |
|-------|--------|
| **Operation** | `SYNQDRIVE_MCE_V1_4_GOVERNANCE_CI_DEDUPLICATION` |
| **Date** | 2026-12-18 (Europe/Berlin) |
| **Reviewer role** | Independent technical re-review after HOLD fixes (**no merge**) |
| **PR** | [#2805](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2805) |
| **Head branch** | `cursor/mce-v1-4-governance-ci-dedup-b2f6` |
| **Exact HEAD** | `53ceb388f2d117dc654d81ca109cce3a9120fcd1` |
| **HOLD-fix commits** | `b48899736260eceed3088c789b6e6a379a53ce64` (artifact path, path filters, certification attestation, gate fail-closed); `53ceb388f2d117dc654d81ca109cce3a9120fcd1` (stop tracking generated results JSON) |
| **Base (`main`)** | `d5d41be8e0dd286a4b660c3eae0b92d3449f1434` |
| **PR merge ref exercised by CI** | `25f1632f5f599f6a52b68277a65429e5a57f9fc5` |
| **Exact-HEAD governance run** | [50283791675](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50283791675) |
| **Prior HOLD** | this file, verdict on `da093e5fbe3057a91046d3c94c47425ad0d0ae7b` |
| **Verdict** | **HOLD** |

This re-review does **not** authorize merge or deploy. Original HOLD text above is preserved.

### Scope re-checked

- HOLD-1 artifact publication and gate consumption
- HOLD-2 `pull_request` / `main` push path-filter union versus deleted workflows on `origin/main`
- HOLD-3 certification identity versus ledger + security bundle
- Gate fail-closed on `head_sha` and unexpected `skip`
- `#2757` `moi-ledger-pr-policy.mjs` unchanged (`git diff origin/main...HEAD` empty)
- MOI runtime remains `RETIRED_NOT_ACTIVATED`; remaining `moi-*.yml` files other than the consolidated workflow are `workflow_dispatch` stubs with `permissions: {}`
- Exact-HEAD run 50283791675, including `governance-core` success and preserved gate identities

Local validators on this HEAD: `moi-ledger-pr-policy` → `fragments-only`; `moi-ledger-validate --layer-a-only` OK (108/108); `moi-security-validate` OK; `verify-moi-runtime-retired` OK; standalone `moi-certification-validate` OK; bundle + four local gates OK; `moi-governance-ci-bundle.test.mjs` 2/2 PASS; `mce-ci-diff-classifier.test.mjs` 8/8 PASS.

### HOLD-fix matrix

| Prior item | Re-review result | Evidence |
|------------|------------------|----------|
| HOLD-1 hidden results artifact not uploaded | **HOLD** (upload repaired; gate consumption still broken) | Non-hidden path uploaded; gates look at the wrong extracted path |
| HOLD-2 path filters not the deleted-workflow union | **PASS** | Tracked-path comparison: 0 PR gaps, 0 push gaps versus `origin/main` union |
| HOLD-3 certification marked pass on policy success alone | **PASS** (bundle semantics) | Certification runs only after ledger + security pass; live log `bundle attestation` |
| Gate fail-closed (`head_sha`, unexpected `skip`) | **PASS** locally; **not exercised in CI** | Adversarial fixtures fail closed; live gates never read the JSON |
| T11 exact-HEAD mandatory governance checks green | **HOLD** | `moi-ledger-validate` **failure** on this SHA |

### HOLD-R1 — Uploaded artifact is not at the path the gate jobs read

HOLD-1’s hidden-file defect is repaired:

- Bundle writes `architecture/scripts/moi/moi-governance-ci-results.json` (not a dotfile). `.gitignore` lists that basename. Commit `53ceb388f` removed the accidentally tracked generated JSON from `b48899736`.
- Exact-HEAD `governance-core` ([job 155096445350](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50283791675/job/155096445350)) concluded **success**.
- Upload log: `With the provided path, there will be 1 file uploaded`; `Artifact moi-governance-ci-results has been successfully uploaded`; artifact ID `17220313884`; size 415 bytes. Run artifacts API `total_count=1`.
- Downloaded zip member list is a single root file: `moi-governance-ci-results.json`. Payload: `head_sha=25f1632f5f599f6a52b68277a65429e5a57f9fc5`, `policy_mode=fragments-only`, all four checks `pass`.
- Bundle log: ledger layer (a) 108/108, unit tests PASS, `verify-moi-runtime-retired: OK`, `workflow-credential-audit: OK`, `moi-security-validate: OK`, `moi-certification-validate: OK (governance-only; bundle attestation)`.

The preserved gate jobs still cannot consume that artifact. `actions/upload-artifact@v4` stores a single-file path by **basename**. `actions/download-artifact@v4` without `path:` extracts into the workspace root. The gate jobs then set:

`MOI_GOVERNANCE_CI_RESULTS_REL: architecture/scripts/moi/moi-governance-ci-results.json`

Exact-HEAD `moi-ledger-validate` ([job 155097276707](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50283791675/job/155097276707)):

- `download-artifact` **success** (`Artifact download completed successfully`, digest `sha256:7e08d9428b9662b328bf51b5800d724708218f2fac9ce0ef8b0a1e6f8a6a4ee4`)
- Gate **failure**:

```
moi-governance-ci-gate: missing bundle results at architecture/scripts/moi/moi-governance-ci-results.json
```

The other three gate jobs use the same download step and the same nested results path. At re-review close they were still queued; they cannot succeed while the extracted file remains at workspace-root `moi-governance-ci-results.json`. Local gates succeed only because the bundle writes the nested path on disk.

This remains a merge blocker: preserved mandatory check identities are red on the candidate SHA even though `governance-core` and the shared validators passed.

Required repair (not applied in this re-review): make download destination and `MOI_GOVERNANCE_CI_RESULTS_REL` the same location. Examples: download into `architecture/scripts/moi`, **or** set the gate env to the extracted basename `moi-governance-ci-results.json`, **or** upload with a glob that preserves the nested path and download into the matching directory. Also still recommended from the original HOLD: `if-no-files-found: error` (live upload still resolved `if-no-files-found: warn`).

### HOLD-2 re-check — path-filter union restored

Current workflow filters include `.github/workflows/moi-*.yml` on both `pull_request` and `push`, and `architecture/scripts/moi/**` on `push`.

Path-filter comparison against the four deleted `origin/main` workflows, evaluated on the union of tracked paths from `origin/main` and this HEAD:

- `pull_request` gaps (legacy covered, new not): **0**
- `push` to `main` gaps: **0**
- Remaining retired stubs such as `.github/workflows/moi-merge-admission.yml` match both the legacy security glob and the new `moi-*.yml` glob on PR and push.

HOLD-2 is closed on this HEAD.

### HOLD-3 re-check — certification identity waits for ledger + security

`moi-governance-ci-bundle.mjs` no longer marks `moi-certification-validate` pass immediately after `resolveValidateMode()`. After policy success it runs ledger and security; only if both pass does it invoke `moi-certification-validate.mjs` with `MOI_GOVERNANCE_CI_BUNDLE_ATTEST=1`. If ledger or security fail, certification is `fail` with `certification requires ledger + security bundle checks pass`.

The attest branch re-checks policy only; it does not re-run ledger/security. That is acceptable **because** the bundle already executed those validators in the same process and refuses to attest unless both passed. Standalone `moi-certification-validate.mjs` without the attest env still chains ledger → retirement → security.

Live `governance-core` log order: ledger OK → security OK → certification bundle attestation OK. HOLD-3 is closed on this HEAD.

Residual (non-blocking relative to HOLD-R1): each gate job still trusts only its own JSON entry. A hand-edited payload could mark certification `pass` independently; the live bundle writer does not emit that combination.

### Gate fail-closed re-check

Local adversarial fixtures against `moi-governance-ci-gate.mjs` with `GITHUB_ACTIONS=true`:

| Fixture | Exit |
|---------|------|
| Missing `GITHUB_SHA` | **1** |
| Missing payload `head_sha` | **1** |
| Present unequal SHAs | **1** |
| `moi-security-validate=skip` | **1** (`unexpected SKIP`) |
| Render skip with `not required on push` | **0** |
| Render skip with any other message | **1** |

The original security-review fail-open on missing SHA is closed in the gate script. Exact-HEAD CI did not reach these checks because HOLD-R1 fails earlier on the missing nested results file.

`#2757` remains intact: policy file unchanged; exact-HEAD bundle used `fragments-only` and `--layer-a-only`.

### Exact-HEAD CI snapshot (re-review)

| Check | Conclusion |
|-------|------------|
| `governance-core (shared bundle)` | **success** (bundle OK; artifact uploaded, 415 bytes) |
| `moi-ledger-validate` | **failure** (download OK; results file missing at nested gate path) |
| `moi-security-validate` | queued at re-review close; same download step and nested path as the failed ledger gate |
| `moi-certification-validate` | queued at re-review close; same download step and nested path |
| `moi-ledger-render (dry-run)` | queued at re-review close; same download step and nested path |
| `MCE registry diff classifier` | success |
| `Cert diff scope classifier` | success |

`governance-core` success is **not** evidence that the preserved mandatory checks consumed a passing bundle.

### Verdict

**HOLD** — do not merge `53ceb388f2d117dc654d81ca109cce3a9120fcd1`.

Blocking item: gate jobs download the published artifact successfully, then fail because `actions/download-artifact@v4` extracts `moi-governance-ci-results.json` at the workspace root while the workflow reads `architecture/scripts/moi/moi-governance-ci-results.json`. Exact-HEAD `moi-ledger-validate` is red.

Closed relative to the prior HOLD: path-filter union (HOLD-2); certification attestation after ledger + security (HOLD-3); gate `head_sha` / unexpected-`skip` fail-closed in the script; non-hidden artifact upload. Those passes do not override HOLD-R1.

```
ARCHITECTURE_GOVERNANCE
- substantive_change: NO
- registry_review: NOT_APPLICABLE
- reason: independent technical re-review evidence only; no module implementation or registry metadata change
```
