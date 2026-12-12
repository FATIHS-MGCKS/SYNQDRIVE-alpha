# MOI Lite LITE-04 — integrated certification package (non-activation)

| Field | Value |
|-------|-------|
| Package | LITE-04 |
| Activation | **NOT CLAIMED** — Normal Mode and V1.2 remain Owner-only |
| Harness | `certification-harness.mjs` — 12 concurrent WS tabletop |
| Matrix audit | `LITE04_ACCEPTANCE_MATRIX_AUDIT.json` |
| Scenarios | `certification/scenarios/lite04-integrated-scenarios.json` (16) |
| Runbooks (prep) | `NORMAL_MODE_ACTIVATION_RUNBOOK.md`, `GOVERNANCE_V1_2_ACTIVATION_PREP_CHECKLIST.md` |

## Local certification (automated)

| ID | Result |
|----|--------|
| LITE04-10WS | **PASS** (12 WS) |
| LITE04-LOAD | **PASS** |
| LITE04-FAIRNESS | **PASS** |
| LITE04-OVERFLOW | **PASS** |
| LITE04-INTENT-DURABILITY | **PASS** |

## Owner-gated (open until activation)

| ID | Blocker |
|----|---------|
| LITE04-EXCLUSIVE | O-06/O-10 negative merge |
| LITE04-RULE | Ruleset enforcement live |
| LITE04-GOV | V1.2 binding |
| LITE04-COST | Runtime meters under load |

Validator: `node architecture/scripts/moi/moi-certification-validate.mjs`