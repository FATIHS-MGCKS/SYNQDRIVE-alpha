# MOI — merge intent contract (LITE-02)

**Status:** **IMPLEMENTED (LITE-02 shadow, LITE-03 recovery)** — records + events + validators + watchdog reconcile; privileged merge deferred to **LITE-04** with Owner O-06.

## Record (`moi.merge.intent.v1`)

Immutable after write. Path: `intents/records/{request_id}.json`.

| Field | Type | Notes |
|-------|------|--------|
| `schema` | `moi.merge.intent.v1` | |
| `request_id` | UUID v4 | Filename key |
| `admitted_at` | ISO-8601 UTC | **Preserved** on reconcile/reschedule |
| `admitted_plan_sha` | 40-char git SHA | Must match admitted MOI Lite plan pin |
| `pr_number` | integer | |
| `pr_head_sha` | 40-char SHA | HEAD freeze target |
| `base_sha` | 40-char SHA | `main` at admission |
| `priority` | 0–100 | Higher runs before lower when reconciling |
| `dependency_request_ids` | string[] | Optional ordering hints |
| `writer_login` | string | Trusted identity at admission |
| `shadow_only` | boolean | `true` until Normal Mode activation |

## Events (`moi.merge.intent.event.v1`)

Path: `intents/events/{request_id}/{event_id}.json`.

| `type` | Meaning |
|--------|---------|
| `ADMITTED` | Record committed |
| `INTEGRATION_QUEUED` | Native workflow queued |
| `INTEGRATION_STARTED` | Active integration job |
| `SHADOW_ATTESTED` | Dual attestation artifact written (no merge) |
| `NEEDS_RECONCILE` | Overflow/cancel/ambiguous — reschedule |
| `MERGED` | Normal Mode only (not LITE-02) |
| `CANCELED` | Explicit withdraw |

Effective status = latest event by `occurred_at`, tie-break `event_id`.

## Trust model

- Labels / comments / `workflow_dispatch` inputs alone are **not** authorization.
- Admission requires trusted `writer_login` and valid `admitted_plan_sha`.
- Idempotency: duplicate integration for same `request_id` + `pr_head_sha` after `SHADOW_ATTESTED` is a no-op.

## Dual attestation (MOI-OD-003)

Artifact directory: `evidence/attestations/{request_id}/shadow.json` (shadow) containing:

- `pr_head_sha`, `base_sha`, `integration_candidate_sha` (merge-tree or PR head in shadow)
- `workflow_run_id`, `captured_at`