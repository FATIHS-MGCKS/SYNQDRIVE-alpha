# PDI — Resumable execution state specification

**Artifact path (runtime):** `architecture/physical-device-inventory/evidence/PDI_EXECUTION_STATE.json` (created on first admitted implementation — not in P2 plan PR).

| Field | Purpose |
|-------|---------|
| `admitted_plan_sha` | 40-char pin from admission record |
| `current_phase` | PDI-P3 … PDI-P8 |
| `open_prs` | URL, HEAD SHA, CI status |
| `completed_prs` | merge SHAs |
| `blocking_findings` | IDs |
| `dependency_status` | PDI-TD-* states |
| `last_main_verified_sha` | After each integration |
| `coordinator_agent_id` | bc-… |
| `limitation_notes` | e.g. no subagent support |

Coordinator updates after each phase exit gate. On resume: read state → fetch `main` → reconcile collision matrix → continue next incomplete task.