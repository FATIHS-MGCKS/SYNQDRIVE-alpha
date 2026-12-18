# Coordinator governance — model policy amendment (V1.3)

| Field | Value |
|-------|-------|
| Operation | `SYNQDRIVE_COORDINATOR_MODEL_POLICY_AMENDMENT` |
| Mode | `BOUNDED_GOVERNANCE_AMENDMENT` |
| Owner decision | `APPROVED_FOR_PR_PREPARATION` |
| Target document | [`architecture/CURSOR_PROJECTS_COORDINATOR.md`](../../CURSOR_PROJECTS_COORDINATOR.md) |
| Version label | **Amendment V1.3 (model policy)** — distinct from **V1.2** §24–§29 (ACTIVE #2691) |

## Summary

- **§6:** Composer 2.5 mandatory default; bounded Grok 4.7 escalation with one escalation per unresolved blocker; subscription-only, zero additional cost.
- **§7.2:** Grok 4.7 required for newly required AI independent reviews; model switch in same session ≠ independence; HOLD when unavailable.
- **§22.3:** Adoption at governance refresh only; preserve certified HEAD review evidence.

## Hard boundaries (attested)

| Boundary | Status |
|----------|--------|
| ZERO_ADDITIONAL_COST | Yes — no external paid APIs |
| MCE V1.0–V1.3 | Preserved — no script/playbook changes in this PR |
| MOI reactivation | No |
| Autonomous merge | **Denied** — Owner merge required §13.1 |
| Production / GitHub settings | No |

## Implementation agent

| Field | Value |
|-------|-------|
| Implementing model (claimed) | Composer 2.5 (`composer-2.5`) |
| Verification | Cloud Agent run metadata / user_info catalog |

## Independent reviews (Grok 4.7)

| Review | Agent id | Model pin | Verdict |
|--------|----------|-----------|---------|
| Technical | `bc-27847b37-e9c3-5358-9f2b-33bc2cc9b976` | `cursor-grok-4.7-high` | **HOLD** → remediated on PR branch; re-verify on final HEAD |
| Security | `bc-ec7415ea-d411-57b9-9945-83b52df3ba42` | `cursor-grok-4.7-high` (assigned) | **PASS** (initial diff) |

Implementing Coordinator turn: **Composer 2.5** (`composer-2.5` per platform catalog).