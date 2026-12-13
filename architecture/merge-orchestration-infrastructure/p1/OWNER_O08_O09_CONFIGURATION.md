# Owner configuration — O-08 and O-09 (LITE-03)

**Checkpoint:** After O-05 live auth success; **before** Normal Mode (O-06/O-07/O-10 ruleset apply).

## O-08 — `allow_update_branch` (base freshness)

| Field | Verified safe value |
|-------|---------------------|
| Location | GitHub → **Settings** → **General** → **Pull Requests** |
| Setting | **Allow maintainers to edit and update pull request branches from the base branch** → **enabled** |
| Rationale | Reduces HEAD/base drift while multiple admitted workstreams run in parallel; MOI integration candidate uses current `main` tip as merge base (see `integration-candidate.mjs`). |
| Verify | Open any PR behind `main` → **Update branch** button available to maintainer; after update, PR `baseRefOid` unchanged, `headRefOid` advances. |
| Rollback | Disable the checkbox. |

**Owner-attested:** UI flag only — agents cannot read this via API without admin scopes.

## O-09 — Kill switch and mode variables

Set under **Settings** → **Secrets and variables** → **Actions** → **Variables** (repository scope).

| Variable | Verified safe value (pre–Normal Mode) | Effect |
|----------|--------------------------------------|--------|
| `MOI_SHADOW_MODE` | `1` | Shadow integration; no privileged App merge (`merge-integration-run.mjs`). |
| `MOI_KILL_SWITCH` | `0` (or unset) | Kill switch off; Legacy fallback not armed (`mode-lib.mjs`). |
| `MOI_MODE` | *(empty — do not set)* | Empty keeps shadow path; **never** set `MOI_NORMAL_MODE` before LITE-04 Owner activation. |
| `MOI_APP_ID` | `6189506` | Already required for auth smoke. |
| `MOI_INSTALLATION_ID` | `192233057` | Already required for auth smoke. |

### Kill-switch drill (no ruleset change)

1. Set `MOI_KILL_SWITCH=1`.
2. Re-run **MOI merge integration** (fixture `fixture_mode=true`) on `main`.
3. Expect runner to take Legacy/kill path or fail closed on privileged merge (see `moi-security-validate.yml` drill).
4. Restore `MOI_KILL_SWITCH=0`.

Do **not** set `MOI_MODE=MOI_NORMAL_MODE` or `MOI_SHADOW_MODE=0` until after isolated enforcement tests and Owner Normal activation runbook.

## Related

- [`MOI_PRE_ACTIVATION_CONFIGURATION.md`](MOI_PRE_ACTIVATION_CONFIGURATION.md)
- [`OWNER_ISOLATED_ENFORCEMENT_TEST_O06_O07_O10.md`](OWNER_ISOLATED_ENFORCEMENT_TEST_O06_O07_O10.md)