# MOI — Queue and lease model

## queue.jsonl (append-only)

Each line:

```json
{
  "request_id": "uuid",
  "enqueued_at": "ISO",
  "priority": 0,
  "workstream_id": "MOI",
  "pr_number": 0,
  "head_sha": "40-char",
  "plan_sha": "40-char",
  "depends_on": ["request_id"],
  "idempotency_key": "stable",
  "status": "QUEUED|INTEGRATING|MERGED|CANCELLED|HELD"
}
```

Status updates = **new** line with same `request_id` and higher `seq` (event sourcing) **or** controller-maintained projection file updated only by controller.

## controller.json

```json
{
  "state_revision": 1,
  "mode": "NORMAL|LEGACY_TRANSITION",
  "lease_holder": "workflow_run_id",
  "lease_token": "random",
  "lease_expires_at": "ISO",
  "fencing_generation": 42,
  "active_request_id": null
}
```

**Fencing:** Merge API calls include `fencing_generation`; stale holder rejected.

## Local feasibility

See `evidence/MOI_P1_LOCAL_FEASIBILITY_NOTES.md` — optimistic lock simulation demonstrates lost-update rejection.