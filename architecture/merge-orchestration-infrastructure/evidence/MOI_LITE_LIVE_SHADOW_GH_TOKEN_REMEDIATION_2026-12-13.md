# MOI Lite live shadow workflow remediation (GH_TOKEN staging)

| Field | Value |
|-------|-------|
| Failed run | [49095396580](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/49095396580) |
| Failed job | `151021129871` — Stage intent record |
| Workflow HEAD | `bcd7643ca9273901e28fefaab37dd8bc1db619b3` |
| Test PR | [#2664](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2664) |
| Root cause | `moi-intent-stage-live-pr.mjs` invoked `gh` without `GH_TOKEN` on staging step (shadow integration step already had `github.token`) |

## Remediation

- Staging step now sets `GH_TOKEN: ${{ github.token }}` and runs trusted `moi-intent-stage-workflow-step.mjs` (no shell / `node -e` interpolation of dispatch inputs).
- `moi-gh-readonly.mjs` — `spawnSync('gh', …)` argv-only; fail-closed when `GH_TOKEN` missing (matches hosted `gh` error hint).
- `moi-intent-input.mjs` — strict digit-only PR numbers; UUID validation before filesystem writes.
- Regression: `moi-intent-stage-workflow-step.test.mjs`, `moi-gh-readonly.test.mjs` wired in `moi-merge-validate.yml`.

## Boundaries

- `permissions` unchanged (`contents: read`, `pull-requests: read`).
- No `MOI_APP_PRIVATE_KEY` / installation token on staging path.
- `github.ref == refs/heads/main` gate retained.