# MOI pre-activation configuration (LITE-03 / LITE-04 prep)

**Status:** **PREP ONLY** — no Normal Mode, no ruleset apply, no privileged merge.

## Repository variables (Owner — GitHub → Settings → Secrets and variables → Actions → Variables)

| Variable | Supported values | Default if unset | Effect |
|----------|------------------|------------------|--------|
| `MOI_MODE` | `SHADOW`, `MOI_NORMAL_MODE`, `LEGACY_FALLBACK_MODE`, `LEGACY` | (empty) → **SHADOW** via `MOI_SHADOW_MODE` | Selects operational path in `mode-lib.mjs` |
| `MOI_SHADOW_MODE` | `0`, `1` | **`1`** in workflows | `1` = shadow integration (no App merge) |
| `MOI_KILL_SWITCH` | `0`, `1`, `true`, `false`, `on`, `off` | off | `1` → **Legacy Fallback**; blocks privileged merge |
| `MOI_APP_ID` | GitHub App numeric id | — | JWT + installation token (non-secret) |
| `MOI_INSTALLATION_ID` | Installation numeric id | — | Repository-scoped install |

**Implemented contract:** `architecture/scripts/moi/mode-constants.mjs`, `mode-lib.mjs`.

### Safe recommended pre-activation values

```text
MOI_SHADOW_MODE=1
MOI_KILL_SWITCH=0
MOI_MODE=          (leave empty)
```

Do **not** set `MOI_MODE=MOI_NORMAL_MODE` until LITE-04 Owner activation (O-09, O-10).

## Secrets (Owner only)

| Secret | Purpose |
|--------|---------|
| `MOI_APP_PRIVATE_KEY` | App JWT + installation token mint |

See [`OWNER_SECRET_PROVISIONING_INSTRUCTIONS.md`](OWNER_SECRET_PROVISIONING_INSTRUCTIONS.md).

## Workflow env flags (never set by Owner on repo)

| Env | Set by | Purpose |
|-----|--------|---------|
| `MOI_PRIVILEGED_MERGE_EXECUTION` | MOI trusted workflows | `0` until LITE-04 activation |
| `MOI_NORMAL_MODE_ACTIVATION` | Owner-only activation runbook | `0` until explicit Normal activation |

## Rulesets

Importable payloads: [`../rulesets/exports/`](../rulesets/exports/). **Do not apply** until O-06/O-07/O-10.