# LITE-02 — native Actions queue capability

| Field | Value |
|-------|-------|
| Concurrency group | `synqdrive-main-integration` |
| Policy | `queue: max` |
| Documented pending limit | 100 per group |
| Workflow | `.github/workflows/moi-merge-integration.yml` |
| Static audit | `architecture/scripts/moi/queue-capability-audit.mjs` |

## Classification

| Layer | Status |
|-------|--------|
| YAML declaration | **VERIFIED** (audit script in CI) |
| Live dual-dispatch FIFO | **MANUAL_PROBE** — dispatch two `workflow_dispatch` runs; observe single active + one `pending` |

## Overflow

When queue depth exceeds native limit, GitHub **cancels** additional runs. MOI intent **records** remain; `reconcileOverflowIntents` appends `NEEDS_RECONCILE` with preserved `admitted_at`.