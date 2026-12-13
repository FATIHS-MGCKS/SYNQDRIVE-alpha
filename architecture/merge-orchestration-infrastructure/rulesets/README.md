# MOI ruleset profile artifacts

**These files are specification and diff targets — not applied autonomously.**

| Profile | File | Live on `main` |
|---------|------|----------------|
| Baseline (O-01 export semantics) | [`profiles/baseline-main-required-checks.reference.json`](profiles/baseline-main-required-checks.reference.json) | **Yes** (Owner evidence O-01) |
| Legacy Fallback | [`profiles/profile-legacy-fallback.json`](profiles/profile-legacy-fallback.json) | **Effective today** (Coordinator + human merge) |
| Normal MOI App | [`profiles/profile-normal-moi-app.target.json`](profiles/profile-normal-moi-app.target.json) | **No** — Owner O-06 @ LITE-04 |

Validation: `node architecture/scripts/moi/ruleset-profile-validate.mjs` and `node architecture/scripts/moi/ruleset-github-export-validate.mjs`.

Importable GitHub REST payloads (Owner apply only): [`exports/normal-moi-app.ruleset.json`](exports/normal-moi-app.ruleset.json).

Apply procedure: Owner exports current ruleset before change; import target profile via GitHub UI or API **only** at activation boundary.