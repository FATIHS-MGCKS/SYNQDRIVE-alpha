# PRS — durable research identity & import idempotency

## Round-trip identity (research export → re-import)

| Identifier | Owner | Purpose |
|------------|-------|---------|
| Server `prospectId` (UUID) | Platform | Canonical record; **never** overwritten by import |
| `export_record_ref` | Platform | Stable reference emitted on **research export**; primary round-trip key |
| `external_research_namespace` + `external_research_id` | External tooling | Batch-local keys; **not** global identity alone |
| Normalized company keys | Platform | Entity resolution (see [ENTITY_RESOLUTION_CONTRACT.md](ENTITY_RESOLUTION_CONTRACT.md)) |

**Resolution order on import:**

1. `export_record_ref` → exact prospect (if present and valid).
2. `(namespace, external_research_id)` → prospect mapping table (durable DB).
3. Entity resolution signals → match / ambiguous / create.

**Spoofing protection:** `export_record_ref` must be HMAC-signed or server-lookup only (implementation P4); imports reject refs pointing to unrelated namespaces.

**Legacy records** without external IDs: match via entity resolution only; optional admin assignment of namespace/id on first successful import.

## Durable import idempotency (beyond Redis)

| Layer | Retention | Purpose |
|-------|-----------|---------|
| Redis `Idempotency-Key` | 24h | HTTP replay protection |
| `ProspectImportBatch.idempotency_key` | **indefinite** (unique) | Durable replay semantics |
| `ProspectImportRow` outcomes | indefinite | Audit + per-row replay |
| Content hash `(namespace, fileSha256, contractVersion)` | configurable | Detect duplicate file re-upload |

**Replay rules:** Re-submitting same idempotency key returns prior batch result. New upload of same file hash without key → new batch with conflict analysis, not silent duplicate creates.

**Worker restart:** BullMQ job id = `importBatchId`; at-least-once delivery safe via batch state machine `PARSING|PREVIEW|COMMITTED|FAILED`.

## Concurrent imports

Optimistic lock on `prospectVersion`; second importer receives `409 IMPORT_CONFLICT` or merge preview.