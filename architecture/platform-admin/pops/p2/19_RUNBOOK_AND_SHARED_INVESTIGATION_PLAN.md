# POPS-P2 — Runbook and shared investigation implementation plan (OD-16 B)

**Owner binding:** RUN-01, **OD-16 Option B** (simplified shared investigation — no task-management subsystem).  
**Subphases:** POPS-P8.1 (registry), POPS-P8.2 (shared progress), POPS-P8.3 (audit hooks).

## Objectives

1. Replace broken incident `runbookUrl: 'docs/...'` relative paths with a **versioned runbook registry** and contextual open action from the incident drawer (F04, AF14).
2. Persist **investigation checklist progress** per incident/runbook with optional team visibility — stored fields only, not a collaboration product.
3. Emit append-only audit events for runbook attach, step completion, and investigation completion without advancing incident lifecycle FSM (P1 `22_`).

## POPS-P8.1 — Runbook registry

| Work item | Detail |
|-----------|--------|
| Data model | `RunbookDefinition` + `RunbookVersion` tables (or JSON registry table) keyed by `runbookId` + semver |
| Delivery API | `GET /master/platform-ops/runbooks/:id` returns sanitized markdown/HTML body refs |
| FE | Drawer `runbookAction: { type: 'registry', runbookId }` opens modal/side panel |
| i18n | `titleRef` / `summaryRef` keys in all **9** locales |
| Security | Read: `master.platform.ops.runbooks.read`; publish: step-up `runbooks.publish` (OD-14) |
| Tests | Contract snapshot; E2E scenario **7** (`36_`) |

## POPS-P8.2 — Shared investigation (OD-16 B)

| Field | Semantics |
|-------|-----------|
| Progress key | `(orgId, incidentId, runbookId)` |
| State | `not_started` → `in_progress` → `paused` → `completed` (P1 state diagram) |
| Shared visibility | Org-scoped read for operators with `investigation.write`; no @mentions, assignments, or SLA engine |
| Notes | Operator free text; **not** legal/audit record — separate from incident resolution note |

**Non-goals:** No multi-user real-time cursors, no ticket cross-linking, no external Slack bridge (out of POPS scope).

## POPS-P8.3 — Audit + retention

- Append events: `runbook_attached`, `investigation_step_completed`, `investigation_completed` to platform audit stream.
- Retention aligned with OD-12 tiers (`25_`) — investigation notes eligible for shorter tier than incident core record.

## Acceptance

| Criterion | Evidence |
|-----------|----------|
| Registry replaces relative URLs | FE unit + scenario 7 |
| Completing steps does not auto-resolve incident | Lifecycle integration test with POPS-P4.3 |
| Nine-locale titles | `i18n:check` + locale snapshots (F01) |
| Permissions fail-closed | Negative JWT tests in POPS-P6.1 |

## Dependencies

- **Hard:** POPS-P6.3 (drawer diagnostics context), POPS-P7.2 (drawer UI).
- **Soft:** POPS-P9 (observability links in runbook steps).