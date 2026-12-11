# PRS — import & synchronization contract

**Owner:** PRS-OD-014, PRS-OD-002, PRS-OD-013

## Unified ingestion sources

| Source | Admission path |
|--------|----------------|
| CSV research file | Upload → parse → validate → preview |
| Manual create | API → validate → persist |
| Manual research edit | API → CRM/research field guards |
| Mistral research result | Job → `REVIEW_REQUIRED` → preview |
| Research re-import | CSV export round-trip |

## Pipeline stages

1. **Input admission** — authz, MFA if required, size limits (see open parameters).
2. **Parsing & normalization** — delimiter detection, UTF-8, phone/date normalization.
3. **Schema validation** — `research-schema.v1.json` rules + business validators.
4. **Entity resolution** — [ENTITY_RESOLUTION_CONTRACT.md](ENTITY_RESOLUTION_CONTRACT.md).
5. **Conflict analysis** — field-level diff vs current snapshot + CRM protections.
6. **Preview** — stable `previewId`, revision token, stale detection.
7. **Confirmation** — explicit row/batch admission; idempotency key header.
8. **Transactional persistence** — snapshot append + projection update.
9. **Audit & history** — import batch rows, actor, diffs.
10. **Derived recalculation** — lead score v1, geocode queue, completeness metrics.

## Idempotency & concurrency

- `Idempotency-Key` on confirm endpoints; 24h Redis **plus** durable batch keys — see [DURABLE_RESEARCH_IDENTITY_CONTRACT.md](DURABLE_RESEARCH_IDENTITY_CONTRACT.md).
- Concurrent imports on same prospect: optimistic locking on `prospectVersion`.
- Partial failure: per-row error report; successful rows committed per admitted slice.

## Field update rules

- Research-owned columns: updatable from research paths if not CRM-locked.
- CRM-protected: rejected in preview with `CRM_FIELD_PROTECTED` error.
- Lower-confidence older research must not overwrite higher-confidence admitted snapshot without explicit override flag (admin permission).

## Limits (proposed defaults — technical parameters)

| Limit | Default proposal | Class |
|-------|------------------|-------|
| Max file size | 10 MiB | TECHNICAL_DESIGN_PARAMETER |
| Max rows per batch | 500 | TECHNICAL_DESIGN_PARAMETER |
| Max concurrent imports per platform | 3 | TECHNICAL_DESIGN_PARAMETER |

## Background processing

Large parses and Mistral batch jobs via BullMQ queue `prospects-ingestion` (name TBD in P2), Redis-backed, multi-replica safe with job dedupe keys.