# Owner secret provisioning — MOI GitHub App (O-05)

**Operation:** `SYNQDRIVE_MOI_LITE_GAP_CLOSEOUT_SECURITY_AND_CI_REMEDIATION`  
**Do not** paste the private key into Cursor, ChatGPT, or any chat channel.  
**Do not** provision until trusted auth workflow is **merged on `main`** ([#2662](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2662) or successor).

## Machine handoff block

| Field | Value |
|-------|-------|
| `SECRET_STORAGE_TYPE` | **GitHub Actions environment secret** (not repository secret) |
| `SECRET_NAME` | `MOI_APP_PRIVATE_KEY` |
| `ENVIRONMENT_NAME` | `moi-trusted-auth` |
| `TRUSTED_WORKFLOW_PATH` | `.github/workflows/moi-app-auth-validate.yml` |
| `TRUSTED_BRANCH_RESTRICTION` | Environment deployment branches: **`main` only**; job `if: github.ref == 'refs/heads/main'`; checkout `ref: refs/heads/main` |
| `REQUIRED_ENVIRONMENT_CONFIGURATION` | Create environment **`moi-trusted-auth`** → **Environment secrets** → add `MOI_APP_PRIVATE_KEY`; **Deployment branches** → **Selected branches** → `main` only (supported on public repos / GitHub Free). Optional: required reviewers (break-glass). Set repository variables (unchanged): `MOI_APP_ID=6189506`, `MOI_INSTALLATION_ID=192233057`. Do **not** duplicate `MOI_APP_PRIVATE_KEY` at repository level. |
| `AUTHENTICATION_TEST_PROCEDURE` | After secret save on environment: **Actions** → **MOI App auth validate** → **Run workflow** (branch **`main`** only). |
| `EXPECTED_SUCCESS_OUTPUT` | `moi-jwt-mint-check: OK app_id=6189506 jwt_len=...` and `moi-app-auth-smoke: LIVE_AUTH_SUCCESS app_id=6189506 installation_id=192233057 repo_scope=1 expires_at=...` |
| Pre-provision (no secret) | `moi-jwt-mint-check: SKIP_PREPROVISION credentials_unset` and `moi-app-auth-smoke: SKIP_PREPROVISION credentials_unset` — **not** live auth success |

## Prerequisites (Owner-attested)

| Item | Value |
|------|-------|
| App slug | `synqdrive-moi-merge-controller` |
| App ID | `6189506` |
| Installation ID | `192233057` |
| Repository variables | `MOI_APP_ID`, `MOI_INSTALLATION_ID` configured |

## PEM install steps

1. GitHub → **Developer settings** → **GitHub Apps** → **synqdrive-moi-merge-controller** → **Private keys** → generate/download PEM.
2. Repository **Settings** → **Environments** → **New environment** → name: **`moi-trusted-auth`**.
3. **Deployment branches** → **Selected branches** → add **`main`** only.
4. **Environment secrets** → **Add** → name `MOI_APP_PRIVATE_KEY`, paste full PEM.
5. Run **MOI App auth validate** on `main` (see above).

## Credential isolation evidence

| Control | Location |
|---------|----------|
| No `pull_request` trigger on auth workflow | `moi-auth-workflow-validate.mjs`, `workflow-credential-audit.mjs` |
| Main ref job guard + main checkout | `moi-app-auth-validate.yml`, `moi-auth-workflow-provenance.mjs` |
| Environment-bound secret (branch-scoped) | This document + workflow `environment: moi-trusted-auth` |
| No credential output | `github-app-lib.mjs`, `moi-app-auth-smoke.mjs` |
| Permission matrix validation | `moi-app-auth-smoke.mjs` |

## Rotation

1. New App private key in GitHub App settings.
2. Update **environment** secret `MOI_APP_PRIVATE_KEY`.
3. Re-run **MOI App auth validate** on `main`.
4. Revoke old App key after `LIVE_AUTH_SUCCESS`.