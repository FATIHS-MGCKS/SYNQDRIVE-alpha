# MOI Owner evidence O-01 — Rulesets and branch protection

| Field | Value |
|-------|-------|
| **Register ID** | O-01 |
| **Provenance** | Owner-supplied export (2026-12-12) — **do not re-request** |
| **Classification** | **OWNER_CONFIGURATION_EVIDENCE** |

## Owner-attested configuration

| Attribute | Value |
|-----------|-------|
| REPOSITORY | FATIHS-MGCKS/SYNQDRIVE-alpha |
| REPOSITORY_RULESETS_TOTAL | 1 |
| CLASSIC_BRANCH_PROTECTION_RULES_VISIBLE | 0 |

Ruleset `main-required-checks` (id **24107763**): enforcement **active**; target **~DEFAULT_BRANCH**; rules: deletion, non_fast_forward, required_status_checks (**S4A PostgreSQL integration** only); `strict_required_status_checks_policy`: **false**; `bypass_actors`: **[]**.

Full JSON recorded in Owner export (`main-required-checks.json`) — fields match P0 partial API read.

## Reconciliation

| Topic | Status |
|-------|--------|
| MOI-P1-BLK-RULESET-VISIBILITY | **CLOSED** for configuration visibility (Owner evidence) |
| Exclusive MOI merge authority | **Not present** — expected until LITE-03 |
| Deploy-critical checks on ruleset | **Gap vs deploy-ci-gate** — unchanged; future ruleset evolution Owner step |

## Future certification (not claimed here)

| Class | Meaning |
|-------|---------|
| **LIVE_CONFIGURATION_VERIFICATION** | Match export to live API when implementation starts |
| **FUTURE_RULESET_ENFORCEMENT_CERTIFICATION** | Positive/negative merge tests after App profile applied |