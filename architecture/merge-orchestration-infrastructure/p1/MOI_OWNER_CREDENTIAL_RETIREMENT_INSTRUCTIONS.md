# Owner-only — MOI credential retirement (after runtime retirement merge)

**Agents must not execute these steps.** No GitHub admin API from Cloud Agents.

## When

After [`decisions/DECISION_MOI_RETIREMENT_2026-12-13.md`](../decisions/DECISION_MOI_RETIREMENT_2026-12-13.md) is on `main` and retirement workflows are blocked.

## Recommended order

1. **GitHub App `synqdrive-moi-merge-controller`** — suspend or uninstall from `FATIHS-MGCKS/SYNQDRIVE-alpha` if no other use (installation id documented in gap closeout evidence).
2. **Repository secret** — remove `MOI_APP_PRIVATE_KEY` from environment `moi-trusted-auth` (if present).
3. **Actions variables** — clear or document frozen values: `MOI_APP_ID`, `MOI_INSTALLATION_ID`, `MOI_MODE`, `MOI_SHADOW_MODE`, `MOI_KILL_SWITCH` (optional: set `MOI_RUNTIME_RETIRED=1` for human visibility only — CI does not depend on it).
4. **Ruleset** — do **not** apply `rulesets/exports/normal-moi-app.ruleset.json`; keep live `main-required-checks` as-is unless separate Owner change.
5. **Audit** — confirm no scheduled workflow can still dispatch retired MOI runtimes (Actions UI → disabled workflows optional; retirement PR uses fail-closed jobs).

## Verification

- Manual `workflow_dispatch` on **MOI merge integration (RETIRED)** must fail with documented error.
- `moi-ledger-validate` on PRs touching ledger fragments still passes.