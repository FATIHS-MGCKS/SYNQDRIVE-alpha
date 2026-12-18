# MCE V1.4 — independent security review

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_MCE_V1_4_GOVERNANCE_CI_DEDUPLICATION` |
| **Date** | 2026-12-18 (Europe/Berlin) |
| **Reviewer role** | Independent security review (**not** the implementer; **no merge**) |
| **PR** | [#2805](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2805) |
| **Head branch** | `cursor/mce-v1-4-governance-ci-dedup-b2f6` |
| **Exact HEAD reviewed** | `e42ee4c7dca1cec8e805446f6cd7893b020e8eb8` |
| **Implementation SHA (CI code)** | `da093e5fbe3057a91046d3c94c47425ad0d0ae7b` |
| **Base (`origin/main`)** | `d5d41be8e0dd286a4b660c3eae0b92d3449f1434` |
| **PR merge ref exercised by CI** | `22754db85b15ed9cf435f93b24487ba89c29c34d` (on `da093e5fb`) |
| **Reviewer execution** | Cloud Agent `bc-15734d11-87fd-5964-9c3a-61141498bf82` (`https://cursor.com/agents/bc-15734d11-87fd-5964-9c3a-61141498bf82`) |
| **Implementer execution** | Cloud Agent `bc-01a2665c-0986-7b77-9026-6223135cb2f6` — **excluded** |
| **`reviewer_model_verified`** | **PARTIAL** — `cursor-cloud` `run-info` returned `originalModelName: null`; assignment is Grok 4.7 |
| **Technical review on branch** | [`MCE_V1_4_GOVERNANCE_CI_DEDUPLICATION_INDEPENDENT_TECHNICAL_REVIEW_2026-12-18.md`](MCE_V1_4_GOVERNANCE_CI_DEDUPLICATION_INDEPENDENT_TECHNICAL_REVIEW_2026-12-18.md) — **HOLD** on `da093e5fb`; this security record is independent and covers current HEAD `e42ee4c7d` |
| **Verdict** | **HOLD** |

This record does **not** authorize merge, deploy, or MOI runtime reactivation.

## Independence attestation

1. This execution did **not** author the V1.4 CI consolidation on `da093e5fb`.
2. Reviewer agent id `bc-15734d11-87fd-5964-9c3a-61141498bf82` **≠** implementer `bc-01a2665c-0986-7b77-9026-6223135cb2f6`.
3. Current HEAD `e42ee4c7d` adds only the independent technical-review evidence file. CI/workflow/bundle/gate blobs are identical to `da093e5fb` (`git diff da093e5fb HEAD --` those paths is empty).
4. Writing this evidence file is the review deliverable. No workflow, validator, or secret material was changed by this reviewer.

## Method

- Fetched `origin/main` and the PR branch; reviewed `origin/main...HEAD`.
- Compared blob SHAs of security validators and retirement guards against `origin/main`.
- Read `.github/workflows/moi-governance-validate.yml`, deleted legacy MOI governance workflows, `moi-governance-ci-bundle.mjs`, `moi-governance-ci-gate.mjs`, `moi-security-validate.mjs`, `workflow-credential-audit.mjs`, `verify-moi-runtime-retired.mjs`, `moi-runtime-retired-guard.mjs`, and `moi-certification-validate.mjs`.
- Ran local validators and adversarial gate fixtures (SHA mismatch, missing SHA, skip, partial bundle, missing artifact).
- Inspected exact-HEAD GitHub Actions run [50280034405](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50280034405) on implementation SHA `da093e5fb`.
- Secret-scanned the unified diff and the new workflow (`permissions: contents: read`; no `secrets.*`).

## Requested verification matrix

| Criterion | Result | Evidence |
|-----------|--------|----------|
| Security validators unchanged in substance | **PASS** (scripts) / **HOLD** (CI invocation of certification chain) | Validator blobs identical to `main`. Bundle no longer executes `moi-certification-validate.mjs`. |
| Workflow credential audit + runtime retirement guards still run | **PASS when the new workflow fires**; **HOLD** on trigger coverage | Live `governance-core` log ran `verify-moi-runtime-retired` and `workflow-credential-audit`. PR filter dropped `.github/workflows/moi-*.yml`. |
| Shared artifact gate cannot green checks without bundle pass | **HOLD** | Hidden results file is not uploaded; `governance-core` still succeeded. Gate treats `skip` as success. Certification can pass while other checks fail. |
| Fail-closed on `head_sha` mismatch in gate script | **PASS** for two present unequal SHAs; **HOLD** for missing SHA | Local fixture: mismatch → exit 1. Missing `payload.head_sha` or missing `GITHUB_SHA` → exit 0. |
| No new secrets / tokens / credentials | **PASS** | Diff scan found no credential material. New workflow requests `contents: read` only. |
| MOI runtime remains RETIRED | **PASS** | Retired stubs unchanged; local and CI `verify-moi-runtime-retired: OK`; `CURRENT_STATE.md` still `RETIRED_NOT_ACTIVATED`. |

## Diff inventory (HEAD vs `main`)

CI / control-plane:

- Added `.github/workflows/moi-governance-validate.yml`
- Deleted `moi-ledger-validate.yml`, `moi-security-validate.yml`, `moi-certification-validate.yml`, `moi-ledger-render.yml`
- Added `architecture/scripts/moi/moi-governance-ci-bundle.mjs`, `moi-governance-ci-gate.mjs`, `moi-governance-ci-bundle.test.mjs`, `.gitignore`
- Classifier dogfood path updated in `architecture/scripts/mce/mce-ci-diff-classifier.mjs`

Unchanged security validators (`git rev-parse` equal to `origin/main`):

| File | Blob |
|------|------|
| `moi-security-validate.mjs` | `3c85d70221315d1cba08eb179a778e9c720f4efd` |
| `workflow-credential-audit.mjs` | `982d4a075a844eca873c829bd86216748bb74250` |
| `verify-moi-runtime-retired.mjs` | `8e66860505ef467ca5a3e38c29bdf50f57a58297` |
| `moi-runtime-retired-guard.mjs` | `4d4e9fe3be70e081ef2992c404e6329507ac12bd` |
| `moi-certification-validate.mjs` | `3c6dc0e34a33c2d8e87e912ac517bc46bb9b38b1` |

## Findings

### HOLD-S1 — Shared results artifact is not published; core job still greens

`moi-governance-ci-bundle.mjs` writes the hidden file `architecture/scripts/moi/.moi-governance-ci-results.json`. Upload uses `actions/upload-artifact@v4` without `include-hidden-files: true`. Default resolved in the live job: `include-hidden-files: false`, `if-no-files-found: warn`.

Exact-HEAD `governance-core` ([job 155083703883](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50280034405/job/155083703883)):

- Bundle ran ledger layer (a) 108/108, unit tests, `verify-moi-runtime-retired: OK`, `workflow-credential-audit: OK`, `moi-security-validate: OK`.
- Warning: `No files were found with the provided path: architecture/scripts/moi/.moi-governance-ci-results.json. No artifacts will be uploaded.`
- Upload step conclusion **success**; `governance-core` conclusion **success**.
- Fail-core step only inspects `steps.bundle.outcome`, not artifact publication.

Gate jobs then fail closed on download (`Artifact not found for name: moi-governance-ci-results`):

| Check | Job | Conclusion on `da093e5fb` |
|-------|-----|---------------------------|
| `moi-ledger-validate` | [155087711575](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50280034405/job/155087711575) | **failure** |
| `moi-security-validate` | [155087711648](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50280034405/job/155087711648) | **failure** |
| `moi-ledger-render (dry-run)` | [155087711630](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50280034405/job/155087711630) | download-artifact **failure** (job finishing at review) |
| `moi-certification-validate` | [155087711640](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50280034405/job/155087711640) | same download step; in progress at review |

On this SHA the missing artifact does **not** green the preserved checks. That fail-closed download behavior is necessary but not sufficient: the shared-artifact gate is not an operating control, and `governance-core` success is not evidence that gate jobs consumed a passing bundle.

Required repair (not applied here): publish a non-hidden results path **or** set `include-hidden-files: true`; fail the core job when upload finds no files (`if-no-files-found: error`).

### HOLD-S2 — Gate can emit green checks without overall bundle pass

Gate jobs run with `if: always() && needs.governance-core.result != 'cancelled'`. They do **not** require `needs.governance-core.result == 'success'`. Each gate trusts only its own JSON entry.

Local adversarial fixtures against `moi-governance-ci-gate.mjs`:

| Fixture | Exit |
|---------|------|
| Matching SHA + `pass` | 0 |
| Present unequal `head_sha` vs `GITHUB_SHA` + `pass` | **1** (`head_sha mismatch`) |
| Missing bundle `head_sha` + `pass` | **0** |
| Missing `GITHUB_SHA` + `pass` | **0** |
| `moi-certification-validate=pass` while security/ledger/render `fail` | **0** for certification; security **1** |
| `moi-security-validate=skip` | **0** (`SKIP`) |
| Missing results file / invalid JSON / missing entry / unknown status | **1** |

`skip` is required for render-on-push, but the gate accepts `skip` for **every** check identity, including `moi-security-validate`. A results payload that marks security `skip` would green the security check without running credential audit or retirement guards.

The committed unit tests cover only pass and fail entries. They do not cover SHA mismatch, missing SHA, skip, or partial-bundle certification.

### HOLD-S3 — `moi-certification-validate` no longer executes the certification chain

Legacy certification CI ran `moi-certification-validate.mjs`:

1. `resolveValidateMode()`
2. `moi-ledger-validate.mjs`
3. `verify-moi-runtime-retired.mjs`
4. `moi-security-validate.mjs` (retirement scan + credential audit + supersede policy)

`moi-governance-ci-bundle.mjs` marks `moi-certification-validate` **pass** immediately after `resolveValidateMode()` succeeds, **before** ledger/security/render run. The certification script itself is not invoked. Combined with HOLD-S2, the preserved certification check can green while security or ledger failed.

On this PR the observed red checks are HOLD-S1 (missing artifact). The semantic gap remains a security-gate defect for the certification identity.

When policy resolution succeeds, the bundle **does** still invoke `moi-security-validate.mjs` once, which still chains `verify-moi-runtime-retired.mjs` and `workflow-credential-audit.mjs`. That is confirmed in the live `governance-core` log. If policy resolution fails, security is marked `fail` without running those scanners (fail-closed for the security identity, scanners not executed).

### HOLD-S4 — Credential / retirement trigger coverage narrowed

Legacy `moi-security-validate.yml` `pull_request` paths included `.github/workflows/moi-*.yml`. The consolidated workflow PR paths include only `.github/workflows/moi-governance-validate.yml`.

A PR that only edits a remaining retired stub (for example `moi-merge-admission.yml`) would previously have started the security workflow and run `verify-moi-runtime-retired.mjs` plus `workflow-credential-audit.mjs`. After this change that dedicated governance workflow does not start from that path set.

`main` push paths likewise omit `.github/workflows/moi-*.yml` and no longer use `architecture/scripts/moi/**` (legacy ledger-validate push filter). Security scanners therefore do not automatically re-run on every MOI script or retired-workflow mutation after merge.

This is a security-coverage HOLD even though the scanner **scripts** are unchanged.

### PASS-S5 — `head_sha` mismatch of two present values is fail-closed

When both `process.env.GITHUB_SHA` and `payload.head_sha` are present and unequal, and `GITHUB_SHA !== 'local'`, the gate exits 1. Reproduced locally.

Residual (part of HOLD-S2): the comparison is skipped if either value is missing. Live PR jobs set `GITHUB_SHA` to the merge SHA (`22754db8…` on `da093e5fb`), and the bundle records `GITHUB_SHA`, so same-run values match. The recorded SHA is the merge commit, not `pull_request.head.sha` (`da093e5fb`). That is consistent within a run, but it is not exact PR-head binding.

### PASS-S6 — No new secrets, tokens, or credentials

- New workflow `permissions: contents: read`. Live job token permissions: `Contents: read`, `Metadata: read`.
- No `secrets.*`, `MOI_APP_PRIVATE_KEY`, write permissions, or `id-token`.
- Unified diff secret-pattern scan: no credential material. The only “credential” hit is existing CURRENT_STATE prose about credential audit remaining ACTIVE.
- Retired MOI workflows remain `permissions: {}` / `workflow_dispatch` fail-closed stubs.

### PASS-S7 — MOI runtime remains RETIRED

- `architecture/merge-orchestration-infrastructure/CURRENT_STATE.md` runtime status remains **RETIRED_NOT_ACTIVATED**.
- Remaining `moi-*.yml` files other than the new governance workflow are retired stubs.
- Local: `node architecture/scripts/moi/moi-security-validate.mjs` → retirement OK, credential audit OK.
- Local: `node architecture/scripts/moi/verify-moi-runtime-retired.mjs` → OK.
- Local: `node architecture/scripts/moi/moi-certification-validate.mjs` → OK (standalone script still chains retirement + security).
- Live bundle log on `da093e5fb`: `verify-moi-runtime-retired: OK`.
- No MOI App auth, merge admission, or privileged merge path was re-enabled.

## Local command evidence

```
node architecture/scripts/moi/moi-security-validate.mjs
  verify-moi-runtime-retired: OK
  workflow-credential-audit: OK
  moi-security-validate: OK (ledger governance; MOI runtime retired)

node architecture/scripts/moi/moi-certification-validate.mjs
  moi-ledger-validate: OK layer=a fragments=108 events=108
  verify-moi-runtime-retired: OK
  moi-security-validate: OK
  moi-certification-validate: OK (governance-only)

node --test architecture/scripts/moi/moi-governance-ci-bundle.test.mjs
  2/2 PASS  (pass entry; fail entry only)
```

## Out of scope / non-claims

- This review does not merge PR #2805.
- Exact-HEAD CI on `e42ee4c7d` had a new `MOI governance validate` run pending at review close ([50283462643](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50283462643)). CI implementation files are unchanged from `da093e5fb`, so HOLD-S1 is expected to reproduce until the hidden-artifact upload is repaired.
- GitHub branch protection / ruleset mutation was not performed. Baseline reference JSON still lists only `S4A PostgreSQL integration` as a required check; Coordinator process still treats the four MOI governance check names as mandatory.
- `i18n-authority-protection` `startup_failure` on `pull_request_target` is a pre-existing workflow condition, not introduced by this PR.

## Verdict

**HOLD** — do not merge `e42ee4c7dca1cec8e805446f6cd7893b020e8eb8`.

Blocking security items:

1. Shared results artifact is not uploaded (`include-hidden-files: false` on a dotfile); `governance-core` still succeeds.
2. Gate can green a check without overall bundle pass (`skip` accepted for security; certification marked pass before ledger/security).
3. `moi-certification-validate` CI identity no longer runs the certification/security chain.
4. Credential-audit / retirement trigger coverage no longer includes `.github/workflows/moi-*.yml`.
5. Gate `head_sha` binding is fail-open when either SHA is missing (mismatch of two present values **does** fail closed).

Passing items that do **not** override HOLD: validator script blobs unchanged; scanners still run inside a fired bundle; no new secrets; MOI runtime remains RETIRED; missing artifact currently fails the preserved checks closed.

```
ARCHITECTURE_GOVERNANCE
- substantive_change: NO
- registry_review: NOT_APPLICABLE
- reason: independent security-review evidence only; no module implementation or registry metadata change
```
