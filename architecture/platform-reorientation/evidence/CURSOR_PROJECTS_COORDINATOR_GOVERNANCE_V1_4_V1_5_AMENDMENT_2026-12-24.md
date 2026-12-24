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
- **§31–§36 (V1.5 + CG145 remediation):** T0/T1/T2 scope tiers; ops §33 A–M; P4/P5/P5.1; repo vs Project store; incident replay index; optional `companion_scope_globs` with §25.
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
bash architecture/scripts/coordinator/validate-coordinator-governance.sh --regression --report
```

Traceability: [`CG145_REQUIREMENT_TRACEABILITY_MATRIX_2026-12-24.md`](CG145_REQUIREMENT_TRACEABILITY_MATRIX_2026-12-24.md) (24 regression scenarios).

## Independent review (Grok 4.7)

Scheduled on final PR HEAD before Owner merge per §7.2 (separate agent execution).

## Activation closeout (append-only — 2026-12-24 UTC)

| Field | Value |
|-------|-------|
| Owner merge | [#2910](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2910) @ `c772467220a2de1ebd4ef593a19ee8170c96d72f` |
| Certified PR HEAD | `70954964174dbf627d0e149703cda6100cf8eae0` |
| Lifecycle closeout | [`CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_4_V1_5_ACTIVATION_CLOSEOUT_2026-12-24.md`](CURSOR_PROJECTS_COORDINATOR_GOVERNANCE_V1_4_V1_5_ACTIVATION_CLOSEOUT_2026-12-24.md) |
| V1.4 / V1.5 status on `main` | **ACTIVE** (§15.5–§15.6) after closeout PR merge |