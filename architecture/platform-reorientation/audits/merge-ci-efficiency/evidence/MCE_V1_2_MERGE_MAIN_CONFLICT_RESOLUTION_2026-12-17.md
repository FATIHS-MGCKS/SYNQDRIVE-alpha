# MCE V1.2 — Main merge conflict resolution (#2775)

| Field | Value |
|-------|--------|
| **PR** | [#2775](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2775) |
| **§18.4 reason** | Verified merge conflict with `origin/main` (guard manifest SHA pin; Master Dashboard #2772 landed on main) |
| **Integrate** | Single `git merge origin/main` — no further main-chasing |
| **Merge commit** | `6f874aceca8a44db4a070132b547a221f7bd7f1b` |
| **Certification HEAD (frozen)** | `b6d3bc823c53bf84e312688a417dbfd20948f646` |

## Resolution

| Path | Action |
|------|--------|
| `backend/package.json` | Git auto-merge retained **#2772** Master Dashboard scripts **and** MCE `test:workstream` + `test:workstream:smoke` |
| `backend/scripts/ops/contracts/production-database-guard-bundle.manifest.sha256` | Conflict resolved via **canonical** `update-production-database-guard-bundle-manifest.sh` (no hand-edited hashes) |
| Lockfiles | No conflict; no `npm install` required |

## Validation

- `mechanical-conflict-recover.spec.sh` — 18/18 pass (includes manifest ↔ package.json drift assert)