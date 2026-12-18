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

---

## REREVIEW_2026-12-18

| Field | Value |
|-------|--------|
| **Operation** | `SYNQDRIVE_MCE_V1_4_GOVERNANCE_CI_DEDUPLICATION` |
| **Date** | 2026-12-18 (Europe/Berlin) |
| **Reviewer role** | Independent security re-review after artifact/gate fixes (**not** the implementer; **no merge**) |
| **PR** | [#2805](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2805) |
| **Head branch** | `cursor/mce-v1-4-governance-ci-dedup-b2f6` |
| **Exact HEAD reviewed** | `53ceb388f2d117dc654d81ca109cce3a9120fcd1` |
| **HOLD-fix commits on that SHA** | `b48899736260eceed3088c789b6e6a379a53ce64` (artifact path, path filters, certification attestation, gate fail-closed); `53ceb388f2d117dc654d81ca109cce3a9120fcd1` (stop tracking generated results JSON) |
| **Base (`origin/main`)** | `d5d41be8e0dd286a4b660c3eae0b92d3449f1434` |
| **PR merge ref exercised by CI** | `25f1632f5f599f6a52b68277a65429e5a57f9fc5` |
| **Exact-HEAD governance run** | [50283791675](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50283791675) |
| **Prior security HOLD** | this file, verdict on `e42ee4c7dca1cec8e805446f6cd7893b020e8eb8` |
| **Reviewer execution** | Cloud Agent `bc-9c7f26ba-b08e-50e0-a7d9-d5546367721b` (`https://cursor.com/agents/bc-9c7f26ba-b08e-50e0-a7d9-d5546367721b`) |
| **Implementer execution** | Cloud Agent `bc-01a2665c-0986-7b77-9026-6223135cb2f6` — **excluded** |
| **Prior security reviewer** | Cloud Agent `bc-15734d11-87fd-5964-9c3a-61141498bf82` — **excluded** |
| **`reviewer_model_verified`** | **YES** — `cursor-cloud` `run-info` returned `originalModelName: grok-4.7-high` |
| **Technical rereview on branch** | [`MCE_V1_4_GOVERNANCE_CI_DEDUPLICATION_INDEPENDENT_TECHNICAL_REVIEW_2026-12-18.md`](MCE_V1_4_GOVERNANCE_CI_DEDUPLICATION_INDEPENDENT_TECHNICAL_REVIEW_2026-12-18.md) — **HOLD** on `53ceb388f`; this security record is independent |
| **Verdict** | **HOLD** |

This re-review does **not** authorize merge, deploy, or MOI runtime reactivation. Original HOLD text above is preserved.

Later branch commits after `53ceb388f` (`26a82df6d` technical rereview, `0fdbc4d2b` / `8a12d3207` artifact-path follow-ups) are **out of scope** for this requested SHA. They are not reviewed here.

### Independence attestation

1. This execution did **not** author the V1.4 CI consolidation or the HOLD-fix commits on `53ceb388f`.
2. Reviewer agent id `bc-9c7f26ba-b08e-50e0-a7d9-d5546367721b` **≠** implementer `bc-01a2665c-0986-7b77-9026-6223135cb2f6` and **≠** prior security reviewer `bc-15734d11-87fd-5964-9c3a-61141498bf82`.
3. Writing this evidence section is the review deliverable. No workflow, validator, or secret material was changed by this reviewer.

### Method

- Checked out `53ceb388f` and compared `origin/main...53ceb388f` plus `72913c7c0..53ceb388f`.
- Re-read `.github/workflows/moi-governance-validate.yml`, `moi-governance-ci-bundle.mjs`, `moi-governance-ci-gate.mjs`, `moi-certification-validate.mjs`, and the four deleted `origin/main` workflow path filters.
- Compared security-validator blobs against `origin/main`.
- Re-ran local validators and adversarial gate fixtures (SHA mismatch, missing SHA, skip, partial bundle, missing artifact, Actions fail-closed).
- Forced a local security-validator failure and confirmed certification is marked `fail`.
- Inspected exact-HEAD run [50283791675](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50283791675), downloaded artifact `17220313884`, and read all four preserved gate job logs.
- Secret-scanned the workflow (`permissions: contents: read`; no `secrets.*`).

### HOLD-fix matrix

| Prior item | Re-review result | Evidence |
|------------|------------------|----------|
| HOLD-S1 shared results artifact not published | **HOLD** (upload repaired; gate consumption still broken) | Non-hidden file uploaded (415 bytes). `download-artifact@v4` extracts basename at workspace root. Gate reads nested path and fails closed. |
| HOLD-S2 gate can green without overall bundle pass | **PASS** in producer + gate script; **not exercised live** | Security/certification `skip` now exit 1. Certification waits for ledger + security. Live gates never read the JSON. |
| HOLD-S3 certification identity skipped the chain | **PASS** (bundle semantics) | Bundle runs ledger + security, then `moi-certification-validate.mjs` with `MOI_GOVERNANCE_CI_BUNDLE_ATTEST=1`. Forced security fail → certification `fail`. |
| HOLD-S4 credential / retirement trigger coverage | **PASS** | PR and `main` push filters include `.github/workflows/moi-*.yml`; push also includes `architecture/scripts/moi/**`. |
| HOLD-S5 / missing SHA fail-open | **PASS** in Actions | `GITHUB_ACTIONS=true` + missing/invalid `GITHUB_SHA` or missing payload `head_sha` → exit 1. |
| No new secrets / tokens / credentials | **PASS** | Workflow still `contents: read`. Live job token: `Contents: read`, `Metadata: read`. |
| MOI runtime remains RETIRED | **PASS** | `CURRENT_STATE.md` still `RETIRED_NOT_ACTIVATED`. Live bundle: `verify-moi-runtime-retired: OK`. |

### HOLD-R1 — Gate jobs cannot consume the uploaded results artifact

HOLD-S1’s hidden-file defect is repaired on `53ceb388f`:

- Bundle writes `architecture/scripts/moi/moi-governance-ci-results.json`. `.gitignore` lists that basename. `53ceb388f` removed the accidentally tracked `.moi-governance-ci-results.json` from `b48899736`. HEAD tree tracks no results JSON.
- Exact-HEAD `governance-core` ([job 155096445350](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50283791675/job/155096445350)) concluded **success**.
- Upload log: `With the provided path, there will be 1 file uploaded`; artifact ID `17220313884`; size 415 bytes. Run artifacts API `total_count=1`.
- Downloaded zip member is a single root file: `moi-governance-ci-results.json`. Payload: `head_sha=25f1632f5f599f6a52b68277a65429e5a57f9fc5`, all four checks `pass`.
- Bundle log: ledger layer (a) 108/108; `verify-moi-runtime-retired: OK`; `workflow-credential-audit: OK`; `moi-security-validate: OK`; `moi-certification-validate: OK (governance-only; bundle attestation)`.

The preserved security gate still cannot consume that artifact. `actions/upload-artifact@v4` stores a single-file path by **basename**. `actions/download-artifact@v4` without `path:` extracts into the workspace root. Gate jobs then set:

`MOI_GOVERNANCE_CI_RESULTS_REL: architecture/scripts/moi/moi-governance-ci-results.json`

Exact-HEAD `moi-security-validate` ([job 155097276768](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50283791675/job/155097276768)):

- `download-artifact` **success**
- Gate **failure**:

```
moi-governance-ci-gate: missing bundle results at architecture/scripts/moi/moi-governance-ci-results.json
```

The same missing-path failure is confirmed on:

| Check | Job | Conclusion |
|-------|-----|------------|
| `moi-ledger-validate` | [155097276707](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50283791675/job/155097276707) | **failure** |
| `moi-security-validate` | [155097276768](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50283791675/job/155097276768) | **failure** |
| `moi-certification-validate` | [155097276752](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50283791675/job/155097276752) | **failure** |
| `moi-ledger-render (dry-run)` | [155097276736](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50283791675/job/155097276736) | **failure** |

This fail-closed outcome does **not** green the preserved checks. It also means the shared-artifact security gate is still not an operating control on this SHA: `governance-core` success is not evidence that `moi-security-validate` consumed a passing bundle.

Residual hardening (non-blocking relative to HOLD-R1): live upload still resolved `if-no-files-found: warn`. Original HOLD asked for `error`.

Required repair (not applied by this reviewer): make the download destination and `MOI_GOVERNANCE_CI_RESULTS_REL` the same location.

### Closed prior HOLD items (script / trigger / producer)

**HOLD-S2.** Gate now accepts `skip` only for `moi-ledger-render` when the message includes `not required on push`. Local fixtures: security skip → exit 1; certification skip → exit 1; unexpected render skip → exit 1. Push-event bundle still emits the allowed render skip and the gate accepts it.

**HOLD-S3.** `moi-certification-validate.mjs` blob changed (`1bc935e62fcf586f6ab54b1c43db0554acf9a48b` vs `main` `3c6dc0e34a33c2d8e87e912ac517bc46bb9b38b1`) to add the attest short-circuit. Standalone invocation without the env still chains ledger → retirement → security. Bundle attests only after ledger + security pass. Local forced `moi-security-validate` failure produced certification `fail` (`certification requires ledger + security bundle checks pass`) and both gates exited 1.

Residual (non-blocking relative to HOLD-R1): each gate still trusts only its own JSON entry. A hand-edited payload could mark certification `pass` independently; the live bundle writer does not emit that combination. Attest env is a local footgun if invoked outside the bundle; CI gate jobs do not set it.

**HOLD-S4.** Consolidated PR paths now include `.github/workflows/moi-*.yml` and `ledger/**`. Push paths include `architecture/scripts/moi/**` and `moi-*.yml`. That restores the retired-stub security trigger that the first review found missing.

**SHA binding.** With `GITHUB_ACTIONS=true`: missing `GITHUB_SHA` → exit 1; invalid `GITHUB_SHA=local` → exit 1; missing payload `head_sha` → exit 1; present unequal SHAs → exit 1; matching 40-hex SHA + `pass` → exit 0. Outside Actions, missing SHA remains fail-open; live PR jobs set `GITHUB_ACTIONS=true`. Recorded SHA is still the merge commit (`25f1632f…`), consistent within a run, not `pull_request.head.sha`.

### Unchanged security validators

| File | Blob vs `origin/main` |
|------|------------------------|
| `moi-security-validate.mjs` | identical `3c85d70221315d1cba08eb179a778e9c720f4efd` |
| `workflow-credential-audit.mjs` | identical `982d4a075a844eca873c829bd86216748bb74250` |
| `verify-moi-runtime-retired.mjs` | identical `8e66860505ef467ca5a3e38c29bdf50f57a58297` |
| `moi-runtime-retired-guard.mjs` | identical `4d4e9fe3be70e081ef2992c404e6329507ac12bd` |
| `moi-certification-validate.mjs` | **changed** (attest branch only) |

### Local command evidence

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

MOI_GOVERNANCE_CI_BUNDLE_ATTEST=1 node architecture/scripts/moi/moi-certification-validate.mjs
  moi-certification-validate: OK (governance-only; bundle attestation)

node --test architecture/scripts/moi/moi-governance-ci-bundle.test.mjs
  2/2 PASS  (pass entry; fail entry only — skip/SHA fixtures still uncovered by committed tests)
```

### Out of scope / non-claims

- This re-review does not merge PR #2805.
- Later SHAs after `53ceb388f` are not attested here.
- GitHub branch protection / ruleset mutation was not performed.
- `i18n-authority-protection` `startup_failure` on `pull_request_target` remains a pre-existing workflow condition.

### Verdict

**HOLD** — do not merge `53ceb388f2d117dc654d81ca109cce3a9120fcd1`.

Blocking security item:

1. Shared results artifact uploads, but preserved gate jobs (including `moi-security-validate`) look at `architecture/scripts/moi/moi-governance-ci-results.json` after `download-artifact@v4` extracts `moi-governance-ci-results.json` at the workspace root. All four mandatory governance checks are red on exact HEAD.

Closed relative to the prior HOLD, and **not** sufficient to override HOLD-R1: path-filter union; certification attestation after ledger + security; unexpected-`skip` rejection; Actions `head_sha` fail-closed; non-hidden artifact upload; unchanged scanner scripts; no new secrets; MOI runtime remains RETIRED.

```
ARCHITECTURE_GOVERNANCE
- substantive_change: NO
- registry_review: NOT_APPLICABLE
- reason: independent security re-review evidence only; no module implementation or registry metadata change
```

---

## FINAL_REREVIEW_2026-12-18

| Field | Value |
|-------|--------|
| **Operation** | `SYNQDRIVE_MCE_V1_4_GOVERNANCE_CI_DEDUPLICATION` |
| **Date** | 2026-12-18 (Europe/Berlin) |
| **Reviewer role** | Independent final security re-review (**not** the implementer; **no merge**) |
| **PR** | [#2805](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2805) |
| **Head branch** | `cursor/mce-v1-4-governance-ci-dedup-b2f6` |
| **Exact HEAD reviewed** | `8a12d32072950678ff3c6d43fc03a6ba3bbc9128` |
| **Implementation commits on that SHA** | `0fdbc4d2bbcbf96cb1165eb675352a54c89fbd5c` (download path repair); `8a12d32072950678ff3c6d43fc03a6ba3bbc9128` (canonical artifact bundle + lean gate jobs) |
| **Base (`origin/main`) at exact-HEAD CI** | `d5d41be8e0dd286a4b660c3eae0b92d3449f1434` |
| **PR merge ref exercised by CI** | `cdf2a0a0c4235dca378671d02e0e0586ac4ee53b` |
| **Exact-HEAD governance run** | [50285018600](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50285018600) |
| **Prior security HOLD** | this file, `REREVIEW_2026-12-18` on `53ceb388f2d117dc654d81ca109cce3a9120fcd1` |
| **Reviewer execution** | Cloud Agent `bc-324e7605-2bc4-5027-892c-2d73621b1457` (`https://cursor.com/agents/bc-324e7605-2bc4-5027-892c-2d73621b1457`) |
| **Implementer execution** | Cloud Agent `bc-01a2665c-0986-7b77-9026-6223135cb2f6` — **excluded** |
| **Prior security reviewers** | `bc-15734d11-87fd-5964-9c3a-61141498bf82`; `bc-9c7f26ba-b08e-50e0-a7d9-d5546367721b` — **excluded** |
| **`reviewer_model_verified`** | **PARTIAL** — `cursor-cloud` `run-info` returned `originalModelName: null`; assignment is Grok 4.7 |
| **Verdict** | **PASS** |

This final re-review does **not** authorize merge, deploy, or MOI runtime reactivation. Original HOLD text and the `53ceb388f` HOLD re-review above are preserved.

A later docs-only commit `77ae3f47d62b1361d687a6466a40ee37912d59fb` appended the `53ceb388f` security re-review. `git diff 8a12d3207 77ae3f47d` for the workflow, bundle, gate, certification, and security-validator paths is empty. This record attests **`8a12d3207`**.

### Independence attestation

1. This execution did **not** author the V1.4 CI consolidation or the HOLD-fix commits on `8a12d3207`.
2. Reviewer agent id `bc-324e7605-2bc4-5027-892c-2d73621b1457` **≠** implementer `bc-01a2665c-0986-7b77-9026-6223135cb2f6` and **≠** prior security reviewers.
3. Writing this evidence section is the review deliverable. No workflow, validator, or secret material was changed by this reviewer.

### Method

- Fetched the PR branch at `8a12d3207` and compared control-plane files against `origin/main` and prior HOLD SHAs.
- Read `.github/workflows/moi-governance-validate.yml`, `moi-governance-ci-bundle.mjs`, `moi-governance-ci-gate.mjs`, `moi-certification-validate.mjs`, `moi-security-validate.mjs`, `workflow-credential-audit.mjs`, `verify-moi-runtime-retired.mjs`, and remaining retired `moi-*.yml` stubs.
- Compared security-validator blobs against `origin/main`.
- Re-ran local validators, adversarial gate fixtures (`GITHUB_ACTIONS=true`), and a forced `moi-security-validate` failure.
- Inspected exact-HEAD run [50285018600](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50285018600), downloaded artifact `17221431558`, hashed the bundled gate script against the committed file, and read all four preserved gate job logs.
- Secret-scanned the workflow (`permissions: contents: read`; no `secrets.*`).

### Requested verification matrix

| Criterion | Result | Evidence |
|-----------|--------|----------|
| Artifact bundle includes gate script from the same commit | **PASS** | Live artifact members: `results.json` + `moi-governance-ci-gate.mjs`. Bundled gate SHA-256 `31b3167fee25626ba152f18da49bc91e287accc09200babbb27f0342f4e78925` equals `git show 8a12d3207:architecture/scripts/moi/moi-governance-ci-gate.mjs` and the merge-commit blob `beb8a937d392689f177b771c21f42d2ccb5742f3`. |
| `head_sha` fail-closed | **PASS** | Actions fixtures: missing/invalid `GITHUB_SHA`, missing payload `head_sha`, and unequal SHAs all exit 1. Live payload `head_sha=cdf2a0a0c4235dca378671d02e0e0586ac4ee53b` matches gate-job `GITHUB_SHA`. |
| No bypass of security validators in the bundle | **PASS** | Live `governance-core` ran `moi-security-validate.mjs` (`verify-moi-runtime-retired: OK`, `workflow-credential-audit: OK`). Certification attested only after ledger + security pass. Forced local security failure marked certification `fail` and both gates exited 1. |
| MOI runtime remains RETIRED | **PASS** | `CURRENT_STATE.md` still `RETIRED_NOT_ACTIVATED`. Remaining `moi-*.yml` files other than the consolidated workflow are `workflow_dispatch` stubs with `permissions: {}`. |

### HOLD-R1 closed — gate jobs consume the same-commit artifact bundle

On `8a12d3207`, `governance-core` stages a canonical directory and uploads artifact `moi-governance-ci-bundle`:

- checkout of merge ref `cdf2a0a0c` (`Merge 8a12d3207 into d5d41be8e`)
- bundle writes `architecture/scripts/moi/moi-governance-ci-results.json`
- staging copies that JSON to `moi-governance-ci-artifact/results.json` **and** copies `architecture/scripts/moi/moi-governance-ci-gate.mjs` into the same directory
- upload log: `With the provided path, there will be 2 files uploaded`; artifact ID `17221431558`; size 1566 bytes; digest `sha256:9a1fbcaa0ffe3dab5c339a452535e1779a3998a9517df9fd0a21e67897037661`
- run artifacts API `total_count=1`

Downloaded zip members:

| Member | Size | SHA-256 |
|--------|------|---------|
| `results.json` | 478 | `5a6dac8a9104f75bb6cb979eb394b07083b74a9750177dc0dfb0ff53fc92c69e` |
| `moi-governance-ci-gate.mjs` | 2732 | `31b3167fee25626ba152f18da49bc91e287accc09200babbb27f0342f4e78925` |

`cmp` of the bundled gate against the file committed at `8a12d3207` succeeded. Gate jobs no longer checkout the repository; they download that artifact into `moi-governance-ci-artifact/` and execute `node moi-governance-ci-artifact/moi-governance-ci-gate.mjs`. Live security-gate log:

```
node "moi-governance-ci-artifact/moi-governance-ci-gate.mjs" moi-security-validate
GITHUB_SHA: cdf2a0a0c4235dca378671d02e0e0586ac4ee53b
MOI_GOVERNANCE_CI_RESULTS_REL: moi-governance-ci-artifact/results.json
moi-security-validate: OK (shared governance bundle)
```

The same artifact ID and digest were consumed by all four preserved checks. Exact-HEAD conclusions:

| Check | Job | Conclusion |
|-------|-----|------------|
| `governance-core (shared bundle)` | [155100809582](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50285018600/job/155100809582) | **success** |
| `moi-ledger-validate` | [155101111404](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50285018600/job/155101111404) | **success** |
| `moi-security-validate` | [155101111356](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50285018600/job/155101111356) | **success** |
| `moi-certification-validate` | [155101111460](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50285018600/job/155101111460) | **success** |
| `moi-ledger-render (dry-run)` | [155101111478](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/50285018600/job/155101111478) | **success** |

HOLD-R1 from the `53ceb388f` re-review is closed on this SHA: the preserved security check consumed a passing bundle produced by the same workflow run and the same commit.

### `head_sha` fail-closed

`moi-governance-ci-gate.mjs` requires, when `GITHUB_ACTIONS=true`:

- `GITHUB_SHA` present and 40-hex
- payload `head_sha` present and equal to `GITHUB_SHA`

Local fixtures with `GITHUB_ACTIONS=true`:

| Fixture | Exit |
|---------|------|
| Matching SHA + `pass` | 0 |
| Present unequal SHAs | **1** |
| Missing payload `head_sha` | **1** |
| Missing `GITHUB_SHA` | **1** |
| Invalid `GITHUB_SHA=local` | **1** |
| `moi-security-validate=skip` | **1** |
| `moi-certification-validate=skip` | **1** |
| Render skip with `not required on push` | 0 |
| Render skip with any other message | **1** |
| Missing results file / invalid JSON / fail entry | **1** |

Live `results.json` records `head_sha=cdf2a0a0c4235dca378671d02e0e0586ac4ee53b`, `policy_mode=fragments-only`, and all four checks `pass`. Gate jobs set `GITHUB_SHA` to that same merge SHA. Binding remains within-run merge-SHA equality, not `pull_request.head.sha` (`8a12d3207`). That is consistent for this workflow and fail-closed on mismatch or absence.

### No bypass of security validators

Live `governance-core` bundle order on `8a12d3207`:

1. ledger layer (a) 108/108 and unit tests
2. `verify-moi-runtime-retired: OK`
3. `workflow-credential-audit: OK`
4. `moi-security-validate: OK (ledger governance; MOI runtime retired)`
5. `moi-certification-validate: OK (governance-only; bundle attestation)`

`moi-governance-ci-bundle.mjs` invokes `moi-security-validate.mjs` directly. Certification attestation (`MOI_GOVERNANCE_CI_BUNDLE_ATTEST=1`) runs only when ledger and security both `pass`. Local forced failure of `moi-security-validate.mjs` produced:

- bundle exit 1
- `moi-security-validate=fail`
- `moi-certification-validate=fail` (`certification requires ledger + security bundle checks pass`)
- both corresponding gates exit 1

Standalone `moi-certification-validate.mjs` without the attest env still chains ledger → retirement → security. Scanner blobs remain identical to `origin/main`:

| File | Blob |
|------|------|
| `moi-security-validate.mjs` | `3c85d70221315d1cba08eb179a778e9c720f4efd` |
| `workflow-credential-audit.mjs` | `982d4a075a844eca873c829bd86216748bb74250` |
| `verify-moi-runtime-retired.mjs` | `8e66860505ef467ca5a3e38c29bdf50f57a58297` |
| `moi-runtime-retired-guard.mjs` | `4d4e9fe3be70e081ef2992c404e6329507ac12bd` |

`moi-certification-validate.mjs` remains the attest-branch change (`1bc935e62fcf586f6ab54b1c43db0554acf9a48b`). Path-filter union versus the four deleted `origin/main` workflows: **0** PR gaps, **0** `main` push gaps; retired stub `.github/workflows/moi-merge-admission.yml` is covered on PR and push.

The attest env is a local footgun if invoked outside the bundle. CI gate jobs do not set it, and the live bundle does not attest unless security already passed.

### MOI runtime remains RETIRED

- `architecture/merge-orchestration-infrastructure/CURRENT_STATE.md`: **RETIRED_NOT_ACTIVATED**
- Retired stubs unchanged: `permissions: {}`, `workflow_dispatch` only
- Local and live: `verify-moi-runtime-retired: OK`
- New workflow token permissions: `Contents: read`, `Metadata: read`
- No `secrets.*`, `MOI_APP_PRIVATE_KEY`, write permissions, or `id-token` in the consolidated workflow

### Residual observations (non-blocking)

- Live upload still resolved `if-no-files-found: warn`. Staging `cp` of both required files fails the core job if either source is missing; this SHA uploaded two files.
- Each gate still trusts its own JSON entry. The live writer emitted all four `pass` after the validators ran.
- Committed unit tests still cover only pass/fail entries. Adversarial SHA/`skip` fixtures were executed in this review.
- `origin/main` later moved to `ce9b8eedaedf3df99b2d02b52b130463a047782b`. This verdict is for exact HEAD `8a12d3207` and the merge ref exercised by run 50285018600.

### Local command evidence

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

GITHUB_EVENT_NAME=pull_request node architecture/scripts/moi/moi-governance-ci-bundle.mjs
  verify-moi-runtime-retired: OK
  workflow-credential-audit: OK
  moi-security-validate: OK
  moi-certification-validate: OK (governance-only; bundle attestation)

forced moi-security-validate failure
  moi-security-validate FAIL
  moi-certification-validate FAIL certification requires ledger + security bundle checks pass
```

### Verdict

**PASS** — security controls requested for `8a12d32072950678ff3c6d43fc03a6ba3bbc9128` hold.

Closed on this SHA: artifact bundle includes the same-commit gate script; gate jobs consume that bundle; Actions `head_sha` is fail-closed; security validators still run inside the bundle with no certification bypass; MOI runtime remains RETIRED.

This PASS does **not** merge PR #2805.

```
ARCHITECTURE_GOVERNANCE
- substantive_change: NO
- registry_review: NOT_APPLICABLE
- reason: independent final security re-review evidence only; no module implementation or registry metadata change
```

