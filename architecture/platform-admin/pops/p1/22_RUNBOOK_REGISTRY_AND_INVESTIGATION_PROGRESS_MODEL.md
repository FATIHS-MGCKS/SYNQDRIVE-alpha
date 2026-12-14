# POPS-P1 — Runbook registry and investigation progress model

**Owner binding:** RUN-01 (C)

## Registry schema (logical)

| Field | Purpose |
|-------|---------|
| `runbookId` | Stable slug |
| `version` | Semver |
| `titleRef` / `summaryRef` | I18N-01 |
| `tags` | `billing`, `queue`, `dimo`, … |
| `steps[]` | Ordered checklist |
| `contentRef` | Delivered body |
| `publishedAt` | |
| `supersedes` | Prior version |

## Investigation progress persistence

```mermaid
stateDiagram-v2
  [*] --> not_started
  not_started --> in_progress: operator_start
  in_progress --> in_progress: step_complete
  in_progress --> paused: operator_pause
  paused --> in_progress: resume
  in_progress --> completed: all_required_steps
  completed --> [*]
```

Stored per `(incidentId, runbookId, operatorId)` with optional shared team visibility (P2 policy).

## Step model

| Field | Notes |
|-------|-------|
| `stepId` | |
| `required` | boolean |
| `completedAt` | |
| `notes` | Operator free text — not legal record |

Completing all **required** steps does **not** change incident lifecycle — operator still ack/recover/resolve (`06_`).

## Audit

Append events: `runbook_attached`, `step_completed`, `runbook_completed`.

## Migration from broken URLs

Replace incident DTO `runbookUrl: 'docs/...'` with `runbookAction: { type: 'registry', runbookId }`.