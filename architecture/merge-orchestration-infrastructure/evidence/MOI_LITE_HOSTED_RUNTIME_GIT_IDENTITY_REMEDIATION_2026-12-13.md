# MOI Lite hosted runtime remediation — git identity + ledger-certified candidate

| Field | Value |
|-------|-------|
| Failed run | [49101940592](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/49101940592) |
| Failed job | `151041844498` — Shadow integration |
| Workflow HEAD | `75ccb033694db19cb79eca05b7134228cad93b40` |
| Test PR | [#2664](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2664) |
| Predecessor | [#2670](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2670) (GH_TOKEN staging — merged) |
| Root cause | `git commit-tree` on hosted runner without `user.name` / `user.email` (empty ident) |

## Remediation

- `git-identity.mjs` — process-scoped `GIT_AUTHOR_*` / `GIT_COMMITTER_*` (optional `MOI_GIT_AUTHOR_NAME` / `MOI_GIT_AUTHOR_EMAIL`); no global `git config`.
- `integration-candidate.mjs` — all `commit-tree` invocations use `moiGitEnv()`.
- `integration-ledger-finalize.mjs` — after validate/render, **recommit** merge parents with finalized ledger tree; return `certified_integration_candidate_sha` (CORRECTION-007).
- `merge-integration-run.mjs` — attestations and equivalence use **certified** SHA after ledger finalize.
- `privileged-merge-execute.mjs` — equivalence allows `ledger_incorporated` certified tree.
- CI: `moi-merge-validate.yml` runs integration candidate tests with `GIT_CONFIG_GLOBAL/SYSTEM=/dev/null`.

## Hosted regression limits

- Live `moi-merge-integration` workflow_dispatch on PR branches remains **`main` ref only** (`github.ref` gate) — unchanged permissions.
- Full live shadow replay for test PR **#2664** requires Owner/manual dispatch on `main` after merge; unit + fixture shadow paths run on every remediation PR.

## Independent reviews (PR #2675)

- Architecture: [`MOI_LITE_HOSTED_RUNTIME_GIT_IDENTITY_INDEPENDENT_REVIEW_2026-12-13.md`](MOI_LITE_HOSTED_RUNTIME_GIT_IDENTITY_INDEPENDENT_REVIEW_2026-12-13.md) — **APPROVE**
- Security: [`MOI_LITE_HOSTED_RUNTIME_GIT_IDENTITY_INDEPENDENT_SECURITY_REVIEW_2026-12-13.md`](MOI_LITE_HOSTED_RUNTIME_GIT_IDENTITY_INDEPENDENT_SECURITY_REVIEW_2026-12-13.md) — **APPROVE**

## Post-merge live shadow replay (Owner / operator — test PR #2664)

1. Merge PR **#2675** on `main` and confirm `main` HEAD includes remediation.
2. On GitHub **Actions** → **MOI merge integration** → **Run workflow** (branch **`main`** only).
3. Inputs:
   - `request_id`: UUID from trusted intent staged for PR **#2664** (or stage fresh intent via trusted path if required).
   - `fixture_mode`: `false`
   - `pr_number`: `2664`
4. Confirm job **Stage intent record** and **Shadow integration** succeed; download artifact `moi-shadow-attestation-<request_id>`.
5. **No** new repository permissions or secrets; privileged merge remains disabled.

## Boundaries

- No new secrets or GitHub permissions.
- Privileged merge / Normal Mode unchanged (fail-closed).