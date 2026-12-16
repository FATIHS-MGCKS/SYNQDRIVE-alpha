# MCE V1.1 — CI measurement baseline (pre-merge of #TBD)

**Baseline era:** post-#2757 `main` @ `cf39bdbbd` (pre-V1.1 classifier extension).

## Recorded (API / workflow metadata)

| Metric | Before V1.1 | After V1.1 (fill post-merge) |
|--------|-------------|------------------------------|
| Classifier modes | `docs_fast`, `full`, `unknown` | + `evidence_ledger_fast` |
| Ledger fragment-only PR P2B5 heavy jobs | **full** (ledger path in FULL_MATRIX) | **NOT_APPLICABLE** when qualified |
| moi-ledger-validate on fragment merge push | layer **(a)** only (#2757) | unchanged |
| Representative docs-only PR heavy job count | see #2748 run (11 skipped P2B5) | TBD qualified fragment PR |
| Cert-invalidating HEAD changes (this PR) | 0 target | log in PR thread |
| Job-minutes (GitHub billing API) | **not retrieved** — token lacks access | **not estimated** |

## Post-merge procedure

1. Open one **evidence-only** PR → record executed vs skipped job names on P2B5 workflow.
2. Open one **ledger-fragment-only** PR → confirm `evidence_ledger_fast`, moi-ledger-validate PASS, P2B5 heavy NOT_APPLICABLE.
3. Append measured rows; **do not** cite savings without run URLs.