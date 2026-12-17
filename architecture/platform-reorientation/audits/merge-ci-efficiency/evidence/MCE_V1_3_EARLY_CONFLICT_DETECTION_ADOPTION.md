# MCE V1.3 — Early conflict detection adoption

## Coordinators / Cloud Agents

1. Run **`mce-certification-preflight.mjs`** before pushing a frozen certification HEAD (Coordinator §18.1 / §18.4).
2. On `VERIFIED_CONFLICT`, apply V1.2 mechanical recovery **before** full matrix CI.
3. During CI status polls, pass GitHub `mergeable` / `mergeable_state` into `classifyMergeability()` (or `coordinatorCiMonitor()`).
4. Do **not** treat `UNRELATED_MAIN_ADVANCEMENT` or `UNKNOWN` as conflict.
5. Cancel obsolete runs only when HEAD was replaced after recovery: `cancelObsoleteCi` + `MCE_CI_CANCEL_AUTHORIZED=1` + branch guard.

## Preserved

- MCE #2757 ledger / reconcile admissions  
- MCE V1.1 dogfood classifier (`architecture/scripts/mce/` → full CI)  
- MCE V1.2 package / lock / workstream recovery  
- Foreign PR branches — **no** CI cancel without `expectedBranch` match