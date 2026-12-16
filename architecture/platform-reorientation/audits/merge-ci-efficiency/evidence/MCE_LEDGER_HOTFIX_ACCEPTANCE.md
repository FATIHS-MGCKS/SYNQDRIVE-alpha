# MCE ledger hotfix — acceptance evidence

## Automated

| Case | Test |
|------|------|
| Sequential fragments-only **push** → layer (a) mode | `mce-ledger-hotfix-policy.test.mjs` — two commits |
| Push ledger edit without admission | same file — throws |
| Wrong PR on admission v2 | `parseReconcileAdmission` negative |
| Fragments-only scope forbids admission path | `assertFragmentsOnlyScope` |

## Post-merge procedure (CI)

1. Merge fragments-only PR A (events only) → `moi-ledger-validate` **push** on `main` uses `--layer-a-only`.
2. Merge fragments-only PR B (events only) → same **PASS** (no generated-hash mismatch).

Documented negative cases enforced in `moi-ledger-pr-policy.mjs`:

- Stale / wrong-PR admission → **FAIL**
- Touch shared retired admission path → **FAIL**
- Modify existing `reconcile-admissions/*.json` → **FAIL**

Authorized reconcile: dedicated PR with render output + one new v2 admission → full validate **PASS** (existing `validateLedgerAgainstFragments` + reconcile mode).