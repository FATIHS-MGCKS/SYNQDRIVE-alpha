# STI-P2 — Startup governance repair (MOI ledger + admission EFFECTIVE)

**Operation:** `SYNQDRIVE_STI_P2_STARTUP_GOVERNANCE_REPAIR`  
**Date:** 2026-12-21 (Europe/Berlin)  
**Owner authorization:** Narrow governance repair merge (STI Project startup admission)

## Problem (startup admission FAIL on `main`)

| Blocker | Cause |
|---------|--------|
| `MOI_LEDGER_DRIFT_ON_MAIN` | Fragments appended without `moi-ledger-render.mjs --write` after subsequent workstreams |
| `STI_OWNER_ADMISSION_NOT_EFFECTIVE` | Canonical record stale post-merge #2737 |
| `SUB_OWNER_ADMISSION_NOT_EFFECTIVE` | Canonical record stale post-merge #2736 |
| `ADMISSION_RECORD_STALE` | Blockers referenced OPEN PRs / queued P2B.5 |

Immutable certified plan digests **not** modified.

## Predecessor attestation (verified)

| PR | Role | Merge / HEAD | Status |
|----|------|--------------|--------|
| [#2736](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2736) | SUB owner admission | merge `a742376e43a512b0ea2399efc0771e9b18213a5e` | **MERGED** |
| [#2737](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2737) | STI owner admission | merge `5a5ca6df51fa069efd5eb0fcc12b300d2efb3ae8` | **MERGED** |
| [#2734](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2734) | PA-01 bilateral | HEAD `4019bf0e0978a87294d7043f2f101b5d53be0a3a` | **MERGED** |
| [#2739](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2739) | MOI ledger repair | merge `f4253e8c70a128168a3841565a24d12d7d970a38` | **MERGED** |

| Workflow | Run | Result |
|----------|-----|--------|
| P2B.5 @ #2734 HEAD `4019bf0e` | [49523528317](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/49523528317) | **success** |

## Corrective action

1. Append MOI ledger fragments (SUB merge backfill, SUB/STI **EFFECTIVE** milestones).  
2. `node architecture/scripts/moi/moi-ledger-render.mjs --write` on `PROGRESS_LEDGER.md`.  
3. Update `STI_P2_OWNER_PLAN_ADMISSION_RECORD.md` and `SUB_P2_OWNER_PLAN_ADMISSION_RECORD.md` to **EFFECTIVE** with accurate gates — no certified plan body edits.

## Out of scope

- STI-P2-PR-001 implementation  
- Stripe Test Mode / production deploy  
- Certified plan amendments  