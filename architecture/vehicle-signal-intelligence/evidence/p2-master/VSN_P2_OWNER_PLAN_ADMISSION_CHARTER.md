# VSN P2 — Owner Plan Admission charter (template)

**Status:** DRAFT — **not** signed. **IMPLEMENTATION_AUTHORIZED: NO.**

Owner completes **one** admission record (issue comment, signed evidence markdown, or dashboard ack) covering all fields below. This **does not** authorize deploy or catalog freeze.

## Admission block (copy for Owner)

```yaml
OPERATION: SYNQDRIVE_VSN_P2_OWNER_PLAN_ADMISSION
WORKSTREAM_ID: VSN-P2
P2_PLAN_SHA: <git SHA of VSN_P2_MASTER_IMPLEMENTATION_PLAN.md on main after merge>
RECONCILIATION_SHA: <git SHA of VSN_P2_AUTONOMY_RECONCILIATION.md>

G4_P2_PLAN_ADMISSION: GRANTED
G5_IMPLEMENTATION_AUTHORIZED: GRANTED  # scope: PH1–PH8 as documented
G5_SLICE_EXCLUSIONS:
  - G3 catalog freeze NOT granted
  - G6 production deploy NOT granted
  - HM implementation scope NOT granted to VSN
  - MOI runtime NOT granted

AUTONOMOUS_MERGE_TO_MAIN: GRANTED_WHEN_PHASE_MERGE_GATES_PASS
COORDINATOR_GOVERNANCE: BIND_TO_ORIGIN_MAIN_AT_EXECUTION_TIME
DEPLOY_AUTHORIZATION: OWNER_ONLY_PER_DSRG

HM_START_PREREQUISITE:
  - HM workstream closeout attested in PH1 evidence
  - Production baseline reconciliation PH1.2 PH1.4

CATALOG_SCOPE_APPROVAL: SEPARATE_G3_OD08_OWNER_MILESTONE

SEALED_OWNER_DECISIONS: VSN-OD-01..10 NOT_REOPENED
BINDING_G5_CONDITIONS: VSN-P1R-01 VSN-P1R-04 VSN-P1R-06 VSN-P1R-08

INDEPENDENT_REVIEW_POLICY:
  - P2 plan review before this charter
  - Technical+security before PH3 PH2-tooling PH6 merges
  - Program review PH8.3
```

## Coordinator obligations after grant

1. Respect write scopes in [`VSN_P2_EXECUTION_MATRIX.md`](VSN_P2_EXECUTION_MATRIX.md).
2. Enforce phase merge table in [`VSN_P2_AUTONOMY_RECONCILIATION.md`](VSN_P2_AUTONOMY_RECONCILIATION.md) §2.
3. Escalate only per Coordinator §11 (scope expansion, deploy, G3 freeze, OD-03 batches).
4. Append MOI fragments; do not hand-edit frozen ledger regions.