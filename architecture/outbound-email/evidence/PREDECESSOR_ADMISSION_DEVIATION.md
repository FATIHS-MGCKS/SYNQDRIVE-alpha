# EMI — Predecessor admission governance deviation (record)

| Field | Value |
|-------|-------|
| **Operation (original)** | `SYNQDRIVE_EMI_P1_TARGET_ARCHITECTURE_AND_ENTITLEMENTS` |
| **Recovery operation** | `SYNQDRIVE_EMI_P1_FINAL_SEAL_AND_PREDECESSOR_ADMISSION_RECOVERY` |
| **Recorded** | 2026-12-11 (Europe/Berlin) |

## What happened

The initial P1 closeout reported:

- `PREDECESSOR_PR_2621_MERGE_VERIFIED=NO`
- `PREDECESSOR_CI_VERIFIED=PARTIAL`

yet P1 target documentation was produced and PR **#2625** was opened **before** independent verification that **#2621** had merged to `main` and before terminal exact-head CI certification was recorded on the P1 branch HEAD.

Owner instruction for P1 allowed stacking on the P0 branch while #2621 was open (`evidence/P1_PREDECESSOR_ADMISSION.md` at P1 start), but the **mandatory final admission gate** requires verified predecessor merge **before** unconditional P1 certification — not satisfied at first closeout.

## Resolution (no retroactive rewrite)

- **Not claimed:** predecessor admission was satisfied before first P1 execution.
- **Preserved:** all P1 documents, `P1_TARGET_ARCHITECTURE_REPORT.md`, and first closeout transcripts/evidence as historical record.
- **Recovered:** after Owner merge of #2621 (`ec513d97de11e73c204a4d29a463f19d1c303041`), branch `cursor/emi-p1-target-architecture-6faf` was rebased to `main` (P1-only delta); see `evidence/P0_PREDECESSOR_MERGE_CERTIFICATION.md`.
- **Seal:** this recovery operation issues `evidence/P1_FINAL_SEAL_EVIDENCE.md` with live GitHub evidence.

## Coordinator posture

Fail-closed certification remains: **P1_FINAL_CERTIFICATION** is **CONDITIONAL** until PR **#2625** exact-head CI reaches terminal success on all required checks.