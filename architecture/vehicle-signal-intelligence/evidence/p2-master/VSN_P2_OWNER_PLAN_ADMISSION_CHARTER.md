# VSN P2 — Owner Plan Admission charter (template)

**Status:** DRAFT — **not** signed. **IMPLEMENTATION_AUTHORIZED: NO.**

Owner completes **one** admission record covering all fields below. Pins must reference **immutable SHAs on `main` after plan PR merge** (see [`VSN_P2_PLAN_CONTENT_DIGEST.md`](VSN_P2_PLAN_CONTENT_DIGEST.md)).

## Admission block (copy for Owner)

```yaml
OPERATION: SYNQDRIVE_VSN_P2_OWNER_PLAN_ADMISSION
WORKSTREAM_ID: VSN
COORDINATOR_CONCURRENCY_GROUP: vsn-p2-program

IMMUTABLE_PINS:
  P2_MASTER_PLAN_SHA: <SHA of plans/VSN_P2_MASTER_IMPLEMENTATION_PLAN.md>
  P2_AUTONOMY_RECONCILIATION_SHA: <SHA of evidence/p2-master/VSN_P2_AUTONOMY_RECONCILIATION.md>
  P2_INDEPENDENT_REVIEW_SHA: 1136bd999885d31fdc5210bfcbe74ae7a8ffb9b1
  P2_FINDINGS_CLOSURE_SHA: <SHA after blocker closure merge>
  P2_DELTA_REVIEW_SHA: <SHA of VSN_P2_DELTA_INDEPENDENT_REVIEW.md parent commit>
  PLAN_PACK_CONTENT_DIGEST: <sha256 from VSN_P2_PLAN_CONTENT_DIGEST.md>

G4_P2_PLAN_ADMISSION: GRANTED
G5_IMPLEMENTATION_AUTHORIZED: GRANTED  # scope: PH1–PH8 as documented
G5_SLICE_EXCLUSIONS:
  - G3 catalog freeze NOT granted
  - G6 production deploy NOT granted
  - HM implementation scope NOT granted to VSN
  - MOI runtime NOT granted
  - HM prerequisite deferral NOT authorized

AUTONOMOUS_MERGE_TO_MAIN: GRANTED_WHEN_PHASE_MERGE_GATES_AND_COORDINATOR_SECTION_9_PASS
COORDINATOR_GOVERNANCE: BIND_TO_ORIGIN_MAIN_AT_EXECUTION_TIME
DEPLOY_AUTHORIZATION: OWNER_ONLY_PER_DSRG

HM_START_PREREQUISITE:
  - VSN_P2_PH1_IMPLEMENTATION_START_GATE PASS (binary; no worker gap-note substitute)

CATALOG_SCOPE_APPROVAL: SEPARATE_G3_OD08_OWNER_MILESTONE

SEALED_OWNER_DECISIONS: VSN-OD-01..10 NOT_REOPENED
BINDING_G5_CONDITIONS: VSN-P1R-01 VSN-P1R-04 VSN-P1R-06 VSN-P1R-08

INDEPENDENT_REVIEW_POLICY:
  - Completed independent review on EVERY autonomously merged PR (lightweight allowed; no waiver)
  - Technical+security before PH2 tooling PH3 PH4 PH5-M4 PH6 PH7 PH8 merges per reconciliation §2
```

## Coordinator obligations after grant

1. Respect write scopes in [`VSN_P2_EXECUTION_MATRIX.md`](VSN_P2_EXECUTION_MATRIX.md).
2. Enforce phase merge table in [`VSN_P2_AUTONOMY_RECONCILIATION.md`](VSN_P2_AUTONOMY_RECONCILIATION.md) §2.
3. Escalate only per Coordinator §11 (scope expansion, deploy, G3 freeze, OD-03 batches).
4. Append MOI fragments under **`workstream_id: VSN`**; do not hand-edit frozen ledger regions.