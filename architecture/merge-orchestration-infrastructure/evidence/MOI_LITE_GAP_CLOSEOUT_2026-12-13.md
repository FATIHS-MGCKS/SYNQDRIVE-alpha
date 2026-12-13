# MOI Lite — operational readiness gap closeout

| Field | Value |
|-------|-------|
| Operation | `SYNQDRIVE_MOI_LITE_OPERATIONAL_READINESS_AND_IMPLEMENTATION_GAP_CLOSEOUT` |
| Admitted plan pin | `cfc7875d661e6311f366a3726336e3ad66e1b9b9` |
| Plan content SHA-256 | `c4e4c9dc954b454dcd9a97cc44b80a5b953169be37556989756a32e5905d4fa2` |
| `main` baseline (start) | `ca8d788e7` |

## Gap verification (pre-remediation)

| ID | Owner observation | Verified |
|----|-------------------|----------|
| GAP-01 | `MOI_SHADOW_MODE` hardcoded | **YES** — workflow `env` literal `1` |
| GAP-02 | No App installation-token path in merge workflow | **YES** — only `github.token` |
| GAP-03 | JWT smoke not live auth | **YES** — local mint only, no API |
| GAP-04 | Integration SHA = PR HEAD | **YES** — `rev-parse` on head only |
| GAP-05 | No privileged merge runner | **YES** — shadow only |
| GAP-06 | Ruleset profile not importable | **YES** — conceptual delta only |
| GAP-07 | LITE-04 tabletop ≠ live enforcement | **YES** — fixture harness only |

## Remediation (this change set)

| Gap | Resolution |
|-----|------------|
| GAP-01 | `vars.MOI_SHADOW_MODE \|\| '1'` on integration + reconcile workflows |
| GAP-02 | `github-app-lib.mjs` + token exchange; wiring in `merge-integration-run.mjs` (disabled in shadow) |
| GAP-03 | `moi-app-auth-smoke.mjs` + `moi-app-auth-validate.yml` (trusted branch only) |
| GAP-04 | `integration-candidate.mjs` merge-tree candidate + dual attestation artifacts |
| GAP-05 | `privileged-merge-execute.mjs` with `MOI_PRIVILEGED_MERGE_EXECUTION=0` |
| GAP-06 | `rulesets/exports/normal-moi-app.ruleset.json` + `ruleset-github-export-validate.mjs` |
| GAP-07 | **Not closed** — requires O-05 smoke + live ruleset apply (O-06/O-07) + LITE-04 activation |

## CI remediation (PR #2662)

| Run | Root cause | Fix |
|-----|------------|-----|
| `49051277248` ledger render | Invalid ledger `event_id` (non–UUID v4: `f3a8…`) | Replaced with `fad729b3-19a4-44d0-8452-1b6b902fb220` + re-render |
| `49051277237` ledger validate | Same fragment validation failure | Same |
| `49051277253` merge validate | Downstream / same ledger gate | Same |

## Certification class (this PR)

| Flag | Value |
|------|-------|
| `IMPLEMENTATION_COMPLETE` (scoped gaps) | **PARTIAL** — code paths present |
| `STATIC_CERTIFICATION_COMPLETE` | **YES** — unit + security validators local |
| `SHADOW_CERTIFICATION_COMPLETE` | **YES** — fixture integration run |
| `LIVE_AUTHENTICATION_VERIFIED` | **NO** — blocked on `MOI_APP_PRIVATE_KEY` |
| `LIVE_ENFORCEMENT_CERTIFIED` | **NO** |
| `NORMAL_MODE_ACTIVATED` | **NO** |

## Owner setup (attested vs verified)

| Item | Owner-attested | Agent live-verified |
|------|----------------|---------------------|
| O-03 App create | **COMPLETE** slug `synqdrive-moi-merge-controller` id `6189506` | **NO** (no private key) |
| O-04 Install | **COMPLETE** installation `192233057` | **NO** |
| Repo vars `MOI_APP_ID` / `MOI_INSTALLATION_ID` | **CONFIGURED** | **NO** |
| Secret `MOI_APP_PRIVATE_KEY` | **NOT PROVISIONED** | **NO** |