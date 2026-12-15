# SUB-P2 — Autonomous execution contract

Post–Owner Plan Admission, Cursor Projects may merge PRs per classification below. **This planning operation does not authorize autonomous merge.**

| Class | Meaning | Examples |
|-------|---------|----------|
| `AFTER_OWNER_PLAN_ADMISSION` | Merge allowed when plan digest matches admission record | PR-001, PR-002 |
| `AUTONOMOUS_AFTER_OWNER_PLAN_ADMISSION` | Same + no cross-workstream blocker | PR-003, PR-012 |
| `REQUIRES_STI_PEER_MERGE` | Blocked until listed STI PR merged | PR-005 (STI-P2-PR-003); T3 financial truth PR-030/052 (STI-P2-PR-010) |
| `OPD-02_NUMERIC_THRESHOLDS` | Runtime grant limits only | PR-022 implements fail-closed mechanics **after** Owner Plan Admission; numeric thresholds + out-of-authority grants need separate Owner approval |
| `STRIPE_TEST_EXECUTION` | Harness vs execution | PR-052 harness: `AUTONOMOUS_AFTER_OWNER_PLAN_ADMISSION`; Stripe Test Mode mutations: `STRIPE_TEST_ADMISSION_REQUIRED` |
| `PRODUCTION_DEPLOY` | Evidence vs deploy | PR-053 evidence pack: autonomous after admission; production deploy: `PRODUCTION_ADMISSION_REQUIRED` |
| `REQUIRES_CBE_GATE_SF1` | Blocked until SF1 certified | PR-010+ financial/access |
| `OWNER_EXPLICIT` | Manual Owner ack | OPD-04 prod catalog, production deploy |

Full per-PR `autonomous` field: `SUB_P2_EXECUTION_PHASE_REGISTER.json` → `implementationPullRequests[]`.

Coordinator V1.2: Exact-Head CI attestation required on each implementation PR HEAD before merge recommendation.