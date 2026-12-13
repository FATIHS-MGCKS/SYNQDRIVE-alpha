# Owner isolated enforcement test — O-06, O-07, O-10

**RULESET_ACTIVATION=DENIED** in autonomous operations — this document is the **Owner-only** procedure for **isolated** or **staged** enforcement validation before LITE-04 Normal Mode.

## Prerequisites

| Item | Status |
|------|--------|
| O-05 `LIVE_AUTH_SUCCESS` on `main` | Required (workflow run on trusted auth workflow) |
| O-01 ruleset export backup | Required before any ruleset edit |
| O-08 / O-09 | Per [`OWNER_O08_O09_CONFIGURATION.md`](OWNER_O08_O09_CONFIGURATION.md) |
| Importable profile | [`../rulesets/exports/normal-moi-app.ruleset.json`](../rulesets/exports/normal-moi-app.ruleset.json) |
| Target profile metadata | [`../rulesets/profiles/profile-normal-moi-app.target.json`](../rulesets/profiles/profile-normal-moi-app.target.json) |

**Do not** apply Normal exclusive profile on production `main` until LITE-04 certification package is Owner-reviewed.

## O-06 — App-only merge (negative test)

**Goal:** Human or `cursor[bot]` direct merge to `main` **fails** when Normal profile is active.

1. Backup current ruleset (O-01).
2. In **test window** (Owner-chosen): import or stage ruleset restricting merge/push on `main` to MOI App actor only (profile export — **not** autonomous agent).
3. Open a trivial docs PR from a non-App identity.
4. Attempt merge via GitHub UI or `gh pr merge` as human → **must fail** (ruleset).
5. Attempt merge via MOI App installation (future Normal path) → **only** allowed path (not exercised in shadow).
6. Restore previous ruleset from O-01 backup.

**Pass evidence:** screenshot or API error message + timestamp; store under `architecture/merge-orchestration-infrastructure/evidence/` (Owner commit).

## O-07 — Required checks parity

**Goal:** Ruleset **required status checks** include production certification contexts used at merge time.

Minimum set for SynqDrive `main` (verify against live ruleset export O-01):

| Context | Source workflow (reference) |
|---------|-----------------------------|
| `CI gate (all critical jobs)` | Path-filtered production-readiness workflows |
| `CI gate (Master Dashboard certification)` | `master-dashboard-certification.yml` |
| `S4A PostgreSQL integration` | S4 foundation workflow |
| MOI validators | `moi-ledger-validate`, `moi-merge-validate`, `moi-security-validate` as applicable |

**Verify (read-only):**

```bash
gh api repos/FATIHS-MGCKS/SYNQDRIVE-alpha/rulesets --jq '.[].name'
# Compare required contexts on active main ruleset to profile-normal-moi-app.target.json
node architecture/scripts/moi/ruleset-github-export-validate.mjs
```

**Pass:** Required contexts on staged/main ruleset match profile export; no weakening of existing production gates.

## O-10 — Cursor bot merge exclusivity (Normal only)

**Goal:** With Normal profile, **`cursor[bot]`** is not a bypass actor for direct merge to `main`.

1. With Normal ruleset staged (same window as O-06).
2. From an open test PR, trigger **Cursor agent merge** (or `gh pr merge` using bot token if configured).
3. **Expect failure** — only MOI App merge identity may merge.
4. Restore O-01 backup ruleset.

**Pass evidence:** failed merge attestation; no successful bot merge SHA on `main`.

## Shadow-mode regression (during LITE-03/04)

While `MOI_SHADOW_MODE=1`:

- **MOI merge integration** must complete with `privileged_merge_executed: false`.
- **MOI App auth validate** must still report `LIVE_AUTH_SUCCESS` when dispatched on `main`.

## Cost

EUR **0** — GitHub Free public repo; no paid runners or org features required for these tests.