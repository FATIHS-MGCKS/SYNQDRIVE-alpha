# PDI — Cursor Projects Coordinator startup contract (post-admission)

**Do not start runtime implementation until admission merge is verified on `main`.**

## Mandatory startup verification

1. Read entire [`AGENTS.md`](../../../AGENTS.md) and [`CURSOR_PROJECTS_COORDINATOR.md`](../../CURSOR_PROJECTS_COORDINATOR.md).
2. Confirm admission PR merged; read [`PDI_PLAN_ADMISSION_RECORD.md`](../plans/PDI_PLAN_ADMISSION_RECORD.md) on `main`.
3. Recompute normative bundle @ `ADMITTED_PLAN_COMMIT_SHA` — must equal `9171603406d4e609f24353696ca41f241bd86e3ee87f852b95c8804803d4fcf1`.
4. Set `AUTONOMOUS_EXECUTION_ACTIVE=YES` only after steps 1–3.

## Execution contract pins

| Field | Value |
|-------|-------|
| **Decision** | `PDI-OD-PLAN-ADMIT` |
| **Plan commit** | `eda00ed23694c6240b9de27973a5c78bdbd6cf03` |
| **Bundle SHA256** | `9171603406d4e609f24353696ca41f241bd86e3ee87f852b95c8804803d4fcf1` |
| **First phase** | **PDI-P3** |
| **First PR scopes** | `PDI-PR-003A-F008`, `PDI-PR-003B-READ-MODELS` (per phase graph) |

## Authorized merges

Nine PR scopes in [`PDI_PR_WRITE_OWNERSHIP_MATRIX.md`](../plans/PDI_PR_WRITE_OWNERSHIP_MATRIX.md); each merge requires exact-HEAD CI, independent review PASS, acceptance evidence, **PDI-T-303** before P3 read-model merge, and architecture reconciliation.

## Blockers (phase-specific)

- **PDI-TD-IAM-MFA-001** — blocks Intelligence **complete** certification, not all P3 work.
- **PDI-TD-VO-SEARCH-001** — blocks typeahead **complete** certification, not unrelated tasks.

## Denied

Production access/deploy/write activation; admission PR self-merge; changes to 14-file normative bundle without new Owner admission; foreign workstream merges.

## Initial resumable state

Load [`PDI_RESUMABLE_EXECUTION_STATE_SPEC.md`](../plans/PDI_RESUMABLE_EXECUTION_STATE_SPEC.md) — initial phase `PDI-P3`, no implementation commits until Coordinator opens first implementation branch.