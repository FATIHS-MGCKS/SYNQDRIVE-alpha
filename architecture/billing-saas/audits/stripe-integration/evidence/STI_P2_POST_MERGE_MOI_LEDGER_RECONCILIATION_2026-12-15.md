# STI-P2 — Post-merge MOI ledger reconciliation (PR #2737)

**Operation:** `SYNQDRIVE_STI_OWNER_ADMISSION_POST_MERGE_LEDGER_RECONCILIATION`  
**Date:** 2026-12-15  
**Predecessor:** [#2737](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2737) merged @ `5a5ca6df51fa069efd5eb0fcc12b300d2efb3ae8`

## Root cause

PR #2737 appended MOI ledger event fragment `e8f1a2b3-c4d5-4e6f-9a8b-1c2d3e4f5061` **without** running `node architecture/scripts/moi/moi-ledger-render.mjs --write` on `architecture/platform-reorientation/PROGRESS_LEDGER.md`.

The generated marker remained:

- `sha256=f181bcd3a8761d886ef7f47b24252f8c94799ab6edefd0119991b4f02b5b093e`
- `fragment_count=35`

Validators recomputed from canonical fragments and expected a different hash (CI reported `4a7d3f5416cbee1f1cffc57183f7f3cef9e96c56a23fe373e8ce78cf55f57ffd` at failed run time — fragment set differed as additional workstream events landed on `main`).

**Not a validator defect** — missing render step after fragment append.

## Corrective action

1. Preserve all historical JSON fragments (including STI pending admission event).  
2. Append merge milestone fragment `f9a0b1c2-d3e4-4f5a-9b8c-7d6e5f4a3b2c` (#2737 merged).  
3. Regenerate ledger tail via canonical tooling (no hand-edited rows).  
4. Re-run MOI validators locally before corrective PR.

## Verification (this branch)

| Check | Result |
|-------|--------|
| `moi-ledger-validate.mjs` | **OK** after `origin/main` merge incl. SUB #2736 (`fragment_count=40`; `sha256=c16cf2adeedd279d3a786f3f810b50fa5bf23fa2e1d0e9c0b7caa350155ca410`) |
| `moi-ledger-render.mjs` | Round-trip per unit tests |
| `moi-certification-validate.mjs` | **OK** |
| `moi-security-validate.mjs` | **OK** |
| `ledger-lib.test.mjs` | **4/4 pass** |
| Immutable STI plan digest `a9b2aac87…` | **UNCHANGED** |
| SUB-owned admission artifacts | **NOT edited** (STI-only repair) |

## Gates preserved

- PA-01 / alignment CI attestation unchanged in this repair  
- SUB Owner admission [#2736](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2736) still **OPEN** for coordinated execution  
- `IMPLEMENTATION_AUTHORIZED=NO` until Owner merges this reconciliation PR and operational gates satisfied

## SUB coordination note

SUB Coordinator owns SUB admission ledger fragments; STI did not modify `plans/subscription-management/evidence/` admission records. Shared artifact: `PROGRESS_LEDGER.md` generated tail only.