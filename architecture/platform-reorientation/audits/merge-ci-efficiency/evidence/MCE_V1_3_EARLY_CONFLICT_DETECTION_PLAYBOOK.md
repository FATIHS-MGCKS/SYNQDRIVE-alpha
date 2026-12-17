# MCE V1.3 — Early conflict detection playbook

**Operation:** `SYNQDRIVE_MCE_V1_3_EARLY_CONFLICT_DETECTION` · **Tracker:** MCE-11  
**Additive to:** MCE V1.2 (#2775), MCE V1.1 (#2766), MCE ledger (#2757)

## Goals (ZERO_ADDITIONAL_COST)

1. **Certification preflight** — detect `VERIFIED_CONFLICT` locally before pushing a certification candidate.
2. **Coordinator mergeability states** — `MERGEABLE`, `VERIFIED_CONFLICT`, `UNKNOWN`, `UNRELATED_MAIN_ADVANCEMENT` during existing CI polls (no new polling service).
3. **Safe obsolete CI cancel** — only owned PR, exact obsolete `head_sha`, `MCE_CI_CANCEL_AUTHORIZED=1`; attest `CANCELLED_OBSOLETE` (never CI PASS).

## Commands

```bash
# Before push (fetches origin/main, read-only)
node architecture/scripts/mce/mce-certification-preflight.mjs
node architecture/scripts/mce/mce-certification-preflight.mjs --json

# Exit codes: 0 = mergeable or unrelated main advance; 2 = VERIFIED_CONFLICT; 3 = UNKNOWN

# After cert-invalidating recovery replaced HEAD (agent/coordinator only)
export MCE_CI_CANCEL_AUTHORIZED=1
export MCE_PR_NUMBER=<n>
export MCE_OBSOLETE_HEAD_SHA=<40-char-obsolete>
export MCE_EXPECTED_BRANCH=cursor/<owned-branch>
node architecture/scripts/mce/mce-cancel-obsolete-ci.mjs
```

## State semantics

| State | Meaning | Treat as conflict? |
|-------|---------|-------------------|
| `MERGEABLE` | `git merge-tree` clean (+ GitHub mergeable when known) | No |
| `VERIFIED_CONFLICT` | merge-tree and/or GitHub `mergeable: false` / `dirty` | **Yes** — recover before expensive CI |
| `UNRELATED_MAIN_ADVANCEMENT` | `main` advanced, tree still merges | **No** — §18.4 certification HEAD freeze applies |
| `UNKNOWN` | invalid inputs or merge-tree failure | **No** — refresh metadata; fail closed on merge |

## Recovery hints (V1.2)

On `VERIFIED_CONFLICT`, preflight emits hints (`packages`, `guard`, `ledger`) via `suggestRecoveryPaths()` → `mechanical-conflict-recover.sh`.

## Reference fixture

PR [#2778](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2778) — `mergeable: false`, `mergeable_state: dirty`, head `4135773579b0a251f4427b6ebc52681ddc638555` (measurement note in `MCE_V1_3_MEASUREMENT_BASELINE_2026-12-17.md`).