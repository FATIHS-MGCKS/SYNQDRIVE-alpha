# CI resource efficiency baseline (post-MOI retirement)

| Field | Value |
|-------|-------|
| Operation | `SYNQDRIVE_MOI_RETIREMENT_AND_COORDINATOR_GOVERNANCE_OPTIMIZATION` §4 |
| `main` @ audit | `eec9f7045cfd190b8270f0f19a865ce93bc96c41` |

## Changes in retirement PR

| Change | Effect |
|--------|--------|
| Retire 7 MOI runtime workflows | Removes optional dispatch paths; no PR triggers on merge/integration |
| Slim `moi-certification-validate` | Drops LITE-04 tabletop harness from mandatory path-filter CI |
| Slim `moi-security-validate` | Drops mode/watchdog/JWT drills; keeps supersede + credential audit + retired-workflow scan |
| Preserve `moi-ledger-validate` / render dry-run | Mandatory governance unchanged |

## Measured baseline (GitHub API sample)

Sample: last 20 completed runs on `main` for retired workflow names (pre-retirement era) showed multi-minute fan-out when merge-validate + certification overlapped MOI paths. Post-retirement, MOI PR surface limited to **ledger + governance** path filters only.

**No paid runners introduced.** `cancel-in-progress: true` retained on remaining MOI governance workflows.