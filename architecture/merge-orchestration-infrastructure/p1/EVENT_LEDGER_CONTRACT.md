# MOI — Event progress ledger contract (P1)

## 1. Goals

- Immutable **append-only** workstream events.
- **No** shared manual edits to generated tail.
- Deterministic ordering for regeneration.
- Normal + Legacy mode parity for **read model**.

## 2. Event fragment schema (v1)

Path: `architecture/merge-orchestration-infrastructure/ledger/events/{workstream_id}/{yyyy-mm}/{event_id}.json`

```json
{
  "schema": "moi.ledger.event.v1",
  "event_id": "uuid-v4",
  "workstream_id": "MOI",
  "occurred_at": "ISO-8601 UTC",
  "type": "WORKSTREAM_OPEN|EVIDENCE|GATE|MILESTONE|...",
  "payload": {},
  "refs": ["path/to/evidence.md"],
  "predecessor_event_id": "optional chain"
}
```

**Write scope:** owning workstream automation only; CI validator rejects cross-WS path writes.

## 3. Canonical ordering

Sort key: `(occurred_at, workstream_id, event_id)` lexicographic with **stable tie-break**.

Duplicate detection: same `event_id` → fail validation.

## 4. Generated view

`architecture/platform-reorientation/PROGRESS_LEDGER.md` **body rows** below frozen snapshot marker are **generated** from fragments + frozen P0 rows.

| Mode | Who commits generated section |
|------|------------------------------|
| **MOI_NORMAL_MODE** | Merge controller in integration commit only |
| **LEGACY_FALLBACK_MODE** | Dedicated `moi-ledger-render` CI job (no merge authority) |

## 5. Migration

1. Freeze current manual rows through P0 merge row.
2. Import historical milestones as synthetic events (one-time script in P5 — **not P1**).
3. Validator ensures no hand-edited rows below generation marker.

## 6. Blocker MOI-P1-BLK-LEDGER-MODE

**Classification:** **IMPLEMENTED (LITE-01)** — fragment store + render/validate CI on `main`; Normal Mode render path deferred to LITE-02+.