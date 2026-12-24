# Coordinator governance — V1.4 review integrity + V1.5 scope companions

| Field | Value |
|-------|-------|
| Operation | `SYNQDRIVE_COORDINATOR_GOVERNANCE_V1_4_V1_5` |
| Mode | `BOUNDED_GOVERNANCE_AMENDMENT` |
| Owner decision | `APPROVED_FOR_PR_PREPARATION` |
| Target document | [`architecture/CURSOR_PROJECTS_COORDINATOR.md`](../../CURSOR_PROJECTS_COORDINATOR.md) |
| Version labels | **Amendment V1.4 (review integrity)** §30 · **Amendment V1.5 (scope companions)** §31 |

## Summary

- **§30 (V1.4):** Mandatory independent-review attestation fields; false-PASS / stale-HEAD prohibition; `REVIEW_INTEGRITY_RECORD` pattern; closes PRS incident class ([#2890](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2890)–[#2909](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2909), exemplar [#2903](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2903)).
- **§31 (V1.5):** Unit implementation scope vs mandatory same-PR companions (authorities, registry, ledger append, evidence); optional `companion_scope_globs` with §25.
- **V1.3 reconciliation:** Activate header §15.4 for merged [#2802](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2802) @ `d5d41be8e0dd286a4b660c3eae0b92d3449f1434` (post-merge closeout gap).

## Hard boundaries (attested)

| Boundary | Status |
|----------|--------|
| Autonomous merge | **Denied** — Owner merge only (§13.1) |
| MOI reactivation | **No** |
| CI workflow changes | **No** |
| MCE V1.0–V1.3 | Preserved — validator is docs-only under `architecture/scripts/coordinator/` |

## Validation

```bash
bash architecture/scripts/coordinator/validate-coordinator-governance.sh
node architecture/scripts/coordinator/validate-coordinator-governance.mjs --regression
```

## Independent review (Grok 4.7)

Scheduled on final PR HEAD before Owner merge per §7.2 (separate agent execution).