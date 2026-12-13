# MOI GitHub App — implementation requirements (LITE-03)

**Status:** **O-03…O-05 COMPLETE** (2026-12-13) — App `synqdrive-moi-merge-controller` id **6189506**, installation **192233057**; environment secret **`MOI_APP_PRIVATE_KEY`** in `moi-trusted-auth`; live smoke run **49054207901** (`LIVE_AUTH_SUCCESS`).

**Owner checkpoints:** O-03 (create), O-04 (install), O-05 (`MOI_APP_PRIVATE_KEY`).

## Purpose

Provide a dedicated merge **identity** for MOI Normal Mode (LITE-04 activation) without granting administration or ruleset self-modification.

## Minimum permissions

Authoritative matrix: [`GITHUB_APP_PERMISSION_MATRIX.md`](GITHUB_APP_PERMISSION_MATRIX.md).

| Permission | Level | Rationale |
|------------|-------|-----------|
| Metadata | Read | Repository identity |
| Contents | Read & write | Merge commits to `main` (controller only) |
| Pull requests | Read & write | Merge API, labels, comments |
| Actions | Read | Observe workflow/check context |
| Checks | Read | Certification parity |
| Administration | **None** | Prevent autonomous ruleset mutation |
| Workflows | **None** | App must not execute untrusted fork PR code |

## Installation scope

- **Single repository:** `FATIHS-MGCKS/SYNQDRIVE-alpha`
- **No** org-wide installation unless Owner explicitly expands (out of Lite scope).

## Credential hygiene

| Secret | Storage | Never in |
|--------|---------|----------|
| App private key | GitHub Actions secret `MOI_APP_PRIVATE_KEY` | Repo, chat, fork `pull_request` workflows |
| App ID | GitHub variable `MOI_APP_ID` (non-secret) | — |
| Installation ID | GitHub variable `MOI_INSTALLATION_ID` (non-secret) | — |

**JWT mint validation (O-05):** `architecture/scripts/moi/moi-jwt-mint-check.mjs` — runs only when secret present; CI uses **SKIP** path.

**Live authentication smoke (trusted):** workflow [`.github/workflows/moi-app-auth-validate.yml`](../../../.github/workflows/moi-app-auth-validate.yml) + `architecture/scripts/moi/moi-app-auth-smoke.mjs` (main / `workflow_dispatch` only).

## Workflow trust model

| Workflow class | App token | `github.token` |
|--------------|-----------|----------------|
| `pull_request` (untrusted) | **Forbidden** | read-only validators |
| `workflow_dispatch` / `schedule` (trusted) | Allowed in dedicated job after mode check | read for reconcile |
| Shadow integration (LITE-02+) | **Forbidden** | read-only |

Static audit: `architecture/scripts/moi/workflow-credential-audit.mjs`.

## Revocation and fail-closed

- App disabled or key rotated without controller update → merge attempts **fail closed**.
- Kill switch `MOI_KILL_SWITCH=1` → **Legacy Fallback** path (Coordinator merge authority); documented in [`DUAL_MODE_TRANSITION.md`](DUAL_MODE_TRANSITION.md).

## Ruleset profiles (not live-applied in LITE-03)

Repository-held JSON under [`../rulesets/profiles/`](../rulesets/profiles/) — Owner applies at LITE-04 (O-06, O-07).

## Evidence checklist (Owner)

1. Record App slug, numeric App ID, Installation ID in [`MOI_P1_OWNER_SETUP_REGISTER.md`](MOI_P1_OWNER_SETUP_REGISTER.md) evidence links.
2. Run JWT mint check from trusted workflow_dispatch (no key output).
3. Isolated negative merge test on **staged** ruleset profile — not production exclusive until LITE-04.