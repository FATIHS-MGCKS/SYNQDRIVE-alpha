# Owner secret provisioning — MOI GitHub App (O-05)

**Operation:** `SYNQDRIVE_MOI_LITE_OPERATIONAL_READINESS_AND_IMPLEMENTATION_GAP_CLOSEOUT`  
**Do not** paste the private key into Cursor, ChatGPT, or any chat channel.

## Prerequisites (Owner-attested complete)

| Item | Value |
|------|-------|
| App slug | `synqdrive-moi-merge-controller` |
| App ID | `6189506` |
| Installation ID | `192233057` |
| Repository variable `MOI_APP_ID` | **CONFIGURED** |
| Repository variable `MOI_INSTALLATION_ID` | **CONFIGURED** |

## Steps (GitHub UI only)

1. Open GitHub → **Settings** → **Developer settings** → **GitHub Apps** → **synqdrive-moi-merge-controller**.
2. Under **Private keys**, generate a new key or use an existing **unexpired** key. Download the `.pem` once (GitHub does not show it again).
3. Open repository **FATIHS-MGCKS/SYNQDRIVE-alpha** → **Settings** → **Secrets and variables** → **Actions** → **Secrets** → **New repository secret**.
4. Name: **`MOI_APP_PRIVATE_KEY`**
5. Value: paste the **entire PEM** file contents (including `-----BEGIN RSA PRIVATE KEY-----` / `END` lines).
6. Save. Do not commit the PEM to git.

## Verification (after secret save)

1. **Actions** → **MOI App auth validate** → **Run workflow** (branch `main`).
2. Expect:
   - `moi-jwt-mint-check: OK app_id=6189506`
   - `moi-app-auth-smoke: OK app_id=6189506 installation_id=192233057 repo_scope=1 ...`
3. If smoke fails, verify installation is **single-repo** on `SYNQDRIVE-alpha` and permissions match [`GITHUB_APP_PERMISSION_MATRIX.md`](GITHUB_APP_PERMISSION_MATRIX.md).

## Credential isolation (agent review summary)

| Control | Status |
|---------|--------|
| Private key only in Actions secret | **Required** |
| Key referenced only in trusted workflows (`moi-app-auth-validate.yml`, `moi-merge-integration.yml` dispatch) | **Enforced** by `workflow-credential-audit.mjs` |
| No `pull_request` workflow may reference secret | **Enforced** |
| Smoke workflow does not print JWT or installation token | **Implemented** |
| Auth smoke does not merge, change rulesets, or mutate settings | **Implemented** |

## Rotation

1. Generate new App private key in GitHub App settings.
2. Update secret `MOI_APP_PRIVATE_KEY`.
3. Re-run **MOI App auth validate**.
4. Revoke old key in App settings after smoke passes.